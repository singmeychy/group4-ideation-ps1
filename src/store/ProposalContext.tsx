import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { GREETING_MESSAGE, ProposalContext, reducer } from "@/store/proposalStore";
import { fetchMessages, postMessage } from "@/features/messages/messagesApi";
import {
  acceptOfferApi,
  approveOfferApi,
  counterOfferApi,
  declineProposalApi,
  fetchForecastVersion,
  fetchProposals,
  generateAgreementApi,
  markAgreementReviewedApi,
  markDeckReadApi,
  sendAgreementApi,
  sendBackOfferApi,
  sendOfferApi,
  setScoresApi,
  signAgreementApi,
  startReviewApi,
  submitForApprovalApi,
  uploadAgreementApi,
  uploadReportApi,
} from "@/features/proposals/proposalsApi";
import { fetchPastDeals, fetchScoring, saveScoring } from "@/features/scoring/scoringApi";
import { clearDrafts } from "@/features/offers/aiDraft";
import { clearForecasts, noteForecastVersion } from "@/features/scoring/forecast";
import { clearHeldForecasts } from "@/features/scoring/offerBasis";
import type { Role } from "@/features/auth/roles";
import { DEFAULT_SCORING, type ScoringConfig } from "@/shared/domain/scoring";
import type { Sender } from "@/types/message";
import type { OfferTerms, Scores } from "@/types/proposal";

/**
 * How often an open tab asks for news. The API allows 120 requests a minute
 * per address, and an office shares one address, so this stays well under.
 */
const MESSAGES_EVERY = 5_000;
const PROPOSALS_EVERY = 30_000;

interface Props {
  /** Who is signed in, or null at the door — nothing is fetched until then. */
  role: Role | null;
  children: ReactNode;
}

export function ProposalProvider({ role, children }: Props) {
  const [state, dispatch] = useReducer(reducer, {
    proposals: [],
    messages: [GREETING_MESSAGE],
    scoring: DEFAULT_SCORING,
    pastDeals: [],
    budget: 3000,
  });
  const [syncFailed, setSyncFailed] = useState(false);
  const [loadState, setLoadState] = useState<"loading" | "failed" | "ready">("loading");

  const proposalsRef = useRef(state.proposals);
  useEffect(() => {
    proposalsRef.current = state.proposals;
  }, [state.proposals]);

  useEffect(() => {
    if (!role) return;
    let live = true;

    async function syncMessages() {
      // A tab nobody is looking at catches up when it is looked at again.
      if (document.hidden) return;
      try {
        const messages = await fetchMessages();
        if (!live) return;
        dispatch({ type: "receiveMessages", messages });
        setSyncFailed(false);
      } catch {
        if (live) setSyncFailed(true);
      }
    }

    async function syncProposals() {
      if (document.hidden) return;
      try {
        const proposals = await fetchProposals(role!);
        if (!live) return;
        dispatch({ type: "receiveProposals", proposals });
        setLoadState("ready");
      } catch {
        if (!live) return;
        setSyncFailed(true);
        setLoadState((s) => (s === "ready" ? s : "failed"));
      }
    }

    /** New results anywhere change the forecasts here too. */
    async function syncForecasts() {
      if (role !== "staff" || document.hidden) return;
      try {
        const { version } = await fetchForecastVersion();
        if (live) noteForecastVersion(version);
      } catch {
        // Asked again at the next turn.
      }
    }

    async function syncStaffData() {
      if (role !== "staff") return;
      try {
        const [scoring, pastDeals] = await Promise.all([fetchScoring(), fetchPastDeals()]);
        if (!live) return;
        dispatch({ type: "setScoring", scoring });
        dispatch({ type: "receivePastDeals", pastDeals });
      } catch {
        // Non-blocking: defaults remain usable if the server is temporarily unreachable.
      }
    }

    function syncAll() {
      void syncProposals();
      void syncMessages();
      void syncForecasts();
    }

    syncAll();
    void syncStaffData();
    const messageTimer = setInterval(() => void syncMessages(), MESSAGES_EVERY);
    const proposalTimer = setInterval(() => {
      void syncProposals();
      void syncForecasts();
    }, PROPOSALS_EVERY);
    document.addEventListener("visibilitychange", syncAll);
    return () => {
      live = false;
      clearInterval(messageTimer);
      clearInterval(proposalTimer);
      document.removeEventListener("visibilitychange", syncAll);
      clearForecasts();
      clearDrafts();
      clearHeldForecasts();
      setLoadState("loading");
      dispatch({ type: "signedOut" });
    };
  }, [role]);

  const sendMessage = useCallback(async (threadId: string, _from: Sender, text: string) => {
    dispatch({ type: "receiveMessages", messages: [await postMessage(threadId, text)] });
  }, []);

  const startReview = useCallback(async (id: string) => {
    const current = proposalsRef.current.find((p) => p.id === id);
    if (!current || current.status !== "submitted") return;
    const updated = await startReviewApi(id);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const markDeckRead = useCallback(async (id: string) => {
    const current = proposalsRef.current.find((p) => p.id === id);
    if (current?.deckReadAt) return;
    const updated = await markDeckReadApi(id);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const setScores = useCallback(async (id: string, scores: Scores) => {
    const updated = await setScoresApi(id, scores);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const declineProposal = useCallback(async (id: string) => {
    const updated = await declineProposalApi(id);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const sendOffer = useCallback(async (id: string, terms: OfferTerms, message: string, guests: number) => {
    const updated = await sendOfferApi(id, terms, message, guests);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const acceptOffer = useCallback(async (id: string) => {
    const updated = await acceptOfferApi(id);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const counterOffer = useCallback(async (id: string, changes: string[], message: string) => {
    const updated = await counterOfferApi(id, changes, message);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const approveOffer = useCallback(async (id: string) => {
    const current = proposalsRef.current.find((p) => p.id === id);
    if (!current || !current.offer) return;
    // The organizer's acceptance lands in `offer_accepted`; the server requires
    // `pending_approval` before approval, so advance it first if needed.
    if (current.status === "offer_accepted") {
      await submitForApprovalApi(id);
    }
    await approveOfferApi(id);
    const withAgreement = await generateAgreementApi(id);
    dispatch({ type: "receiveProposals", proposals: [withAgreement] });
  }, []);

  const sendBackOffer = useCallback(async (id: string, note: string) => {
    const current = proposalsRef.current.find((p) => p.id === id);
    if (!current) return;
    if (current.status === "offer_accepted") {
      await submitForApprovalApi(id);
    }
    const updated = await sendBackOfferApi(id, note);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const markAgreementReviewed = useCallback(async (id: string) => {
    const updated = await markAgreementReviewedApi(id);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const sendAgreement = useCallback(async (id: string) => {
    const current = proposalsRef.current.find((p) => p.id === id);
    if (!current) return;
    if (!current.agreement) {
      await generateAgreementApi(id);
    }
    if (!current.agreement?.reviewedAt) {
      await markAgreementReviewedApi(id);
    }
    const updated = await sendAgreementApi(id);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const signAgreement = useCallback(async (id: string, name: string) => {
    const updated = await signAgreementApi(id, name);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const uploadAgreement = useCallback(async (id: string, file: File) => {
    const updated = await uploadAgreementApi(id, file);
    dispatch({ type: "receiveProposals", proposals: [updated] });
  }, []);

  const uploadReport = useCallback(async (id: string, file: File, anyway: boolean) => {
    const updated = await uploadReportApi(id, file, anyway);
    // Its codes are now past events, so every forecast may change.
    clearForecasts();
    dispatch({ type: "receiveProposals", proposals: [updated] });
    void fetchPastDeals()
      .then((pastDeals) => dispatch({ type: "receivePastDeals", pastDeals }))
      .catch(() => undefined);
  }, []);

  const updateScoring = useCallback(async (scoring: ScoringConfig) => {
    const saved = await saveScoring(scoring);
    dispatch({ type: "setScoring", scoring: saved });
  }, []);

  return (
    <ProposalContext.Provider
      value={{
        ...state,
        dispatch,
        sendMessage,
        startReview,
        markDeckRead,
        setScores,
        declineProposal,
        sendOffer,
        acceptOffer,
        counterOffer,
        approveOffer,
        sendBackOffer,
        markAgreementReviewed,
        sendAgreement,
        signAgreement,
        uploadAgreement,
        uploadReport,
        updateScoring,
        syncFailed,
        loadState,
      }}
    >
      {children}
    </ProposalContext.Provider>
  );
}
