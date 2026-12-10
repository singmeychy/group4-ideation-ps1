import { useState } from "react";
import { useProposals, type PromoDraft } from "../context/proposalStore";
import type { Proposal } from "../types/proposal";
import { DISCOUNTS, codeError, draftPromo, quantityError } from "../lib/promo";
import Icon from "./Icon";
import { Badge, Button, Card, EmptyState, Meter, SectionTitle } from "./ui";
import { cn } from "../lib/cn";

/**
 * Where the partnership team runs promo codes: approve a proposal and it
 * lands here waiting for codes, which an admin sets and can later adjust.
 * Organizers never mint their own — the codes are Grab's side of the deal.
 */
export default function StaffPromos() {
  const { proposals } = useProposals();
  const [editing, setEditing] = useState<string | null>(null);

  const live = proposals.filter((p) => p.promo);
  const waiting = proposals.filter((p) => p.status === "approved" && !p.promo);

  const issued = live.reduce((n, p) => n + p.promo!.quantity, 0);
  const redeemed = live.reduce((n, p) => n + p.promo!.redeemed, 0);
  // A code has to be unique across campaigns or reporting cannot split them.
  const takenCodes = live.map((p) => p.promo!.code);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-ink">Promos</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Issue and manage the codes behind every approved partnership.
        </p>
      </div>

      {live.length === 0 && waiting.length === 0 ? (
        <Card>
          <EmptyState icon="ticket" title="No promo codes yet">
            Approve a proposal and it appears here, ready for you to set its
            code, discount and volume.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Campaigns live" value={live.length} />
            <Stat label="Awaiting codes" value={waiting.length} tone={waiting.length ? "warn" : undefined} />
            <Stat label="Codes issued" value={issued} />
            <Stat label="Redeemed" value={redeemed} tone="brand" />
          </div>

          {/* The queue of work: approved, but guests still cannot ride. */}
          {waiting.length > 0 && (
            <section>
              <SectionTitle hint={`${waiting.length} approved`}>
                Waiting for codes
              </SectionTitle>
              <Card className="divide-y divide-line">
                {waiting.map((p) => (
                  <PromoRow
                    key={p.id}
                    proposal={p}
                    takenCodes={takenCodes}
                    editing={editing === p.id}
                    onEdit={() => setEditing(p.id)}
                    onClose={() => setEditing(null)}
                  />
                ))}
              </Card>
            </section>
          )}

          {live.length > 0 && (
            <section>
              <SectionTitle hint={`${live.length} running`}>
                Live campaigns
              </SectionTitle>
              <Card className="divide-y divide-line">
                {live.map((p) => (
                  <PromoRow
                    key={p.id}
                    proposal={p}
                    takenCodes={takenCodes.filter((c) => c !== p.promo!.code)}
                    editing={editing === p.id}
                    onEdit={() => setEditing(p.id)}
                    onClose={() => setEditing(null)}
                  />
                ))}
              </Card>
            </section>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Stat */

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "brand" | "warn";
}) {
  return (
    <Card className="p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-4">
        {label}
      </p>
      <p
        className={cn(
          "tnum mt-1 text-2xl font-bold",
          tone === "brand" ? "text-brand-dark" : tone === "warn" ? "text-warn" : "text-ink"
        )}
      >
        {value.toLocaleString()}
      </p>
    </Card>
  );
}

/* --------------------------------------------------------------- PromoRow */

/** One partnership: its codes if issued, the setup form when being edited. */
function PromoRow({
  proposal: p,
  takenCodes,
  editing,
  onEdit,
  onClose,
}: {
  proposal: Proposal;
  takenCodes: string[];
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
}) {
  const promo = p.promo;

  return (
    <div className="p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-ink">{p.eventName}</p>
          <p className="truncate text-[11.5px] text-ink-3">
            {p.contactEmail} · {p.location}
          </p>
        </div>
        {!editing &&
          (promo ? (
            <Button size="sm" variant="secondary" icon="tag" onClick={onEdit}>
              Edit codes
            </Button>
          ) : (
            <Button size="sm" icon="ticket" onClick={onEdit}>
              Set up codes
            </Button>
          ))}
      </div>

      {!editing && promo && (
        <>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="tnum inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1 text-[12.5px] font-bold text-ink">
              <Icon name="tag" size={13} className="text-ink-4" />
              {promo.code}
            </span>
            <Badge tone="info">{promo.discount}</Badge>
          </div>
          <div className="mt-2.5 flex items-center gap-3">
            <Meter value={(promo.redeemed / promo.quantity) * 100} className="flex-1" />
            <p className="tnum shrink-0 text-[11.5px] text-ink-2">
              {promo.redeemed.toLocaleString()} / {promo.quantity.toLocaleString()}
            </p>
          </div>
        </>
      )}

      {/* Not yet issued: say what the organizer is waiting on. */}
      {!editing && !promo && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-warn">
          <Icon name="clock" size={13} className="shrink-0" />
          Approved — the organizer cannot share anything until codes are issued.
        </p>
      )}

      {editing && (
        <PromoForm proposal={p} takenCodes={takenCodes} onClose={onClose} />
      )}
    </div>
  );
}

/* -------------------------------------------------------------- PromoForm */

/** Sets a campaign's code, discount and volume. */
function PromoForm({
  proposal: p,
  takenCodes,
  onClose,
}: {
  proposal: Proposal;
  takenCodes: string[];
  onClose: () => void;
}) {
  const { dispatch } = useProposals();
  const existing = p.promo;
  const start = existing ?? draftPromo(p);

  const [code, setCode] = useState(start.code);
  const [discount, setDiscount] = useState(start.discount);
  const [quantity, setQuantity] = useState(String(start.quantity));
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const redeemed = existing?.redeemed ?? 0;
  const codeIssue = codeError(code, takenCodes);
  const qtyIssue = quantityError(Number(quantity), redeemed);

  function save() {
    if (codeIssue || qtyIssue) return;
    const draft: PromoDraft = { code, discount, quantity: Number(quantity) };
    dispatch({
      type: existing ? "updatePromo" : "issuePromo",
      id: p.id,
      promo: draft,
    });
    onClose();
  }

  return (
    <div className="mt-3 rounded-xl border border-line bg-canvas p-3.5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_120px]">
        <Field label="Code" error={codeIssue}>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            spellCheck={false}
            className={cn(
              "tnum h-10 w-full rounded-lg border bg-surface px-3 text-[13px] font-bold text-ink outline-none transition-colors",
              codeIssue ? "border-danger-line" : "border-line focus:border-brand"
            )}
          />
        </Field>

        <Field label="Discount">
          <select
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-[13px] text-ink outline-none transition-colors focus:border-brand"
          >
            {DISCOUNTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Codes" error={qtyIssue}>
          <input
            value={quantity}
            onChange={(e) => setQuantity(e.target.value.replace(/[^0-9]/g, ""))}
            inputMode="numeric"
            className={cn(
              "tnum h-10 w-full rounded-lg border bg-surface px-3 text-[13px] font-semibold text-ink outline-none transition-colors",
              qtyIssue ? "border-danger-line" : "border-line focus:border-brand"
            )}
          />
        </Field>
      </div>

      <p className="mt-2 text-[11.5px] text-ink-4">
        {p.codesNeeded.toLocaleString()} codes were agreed during review, for{" "}
        {p.audienceSize.toLocaleString()} guests.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          icon="check"
          disabled={!!codeIssue || !!qtyIssue}
          onClick={save}
        >
          {existing ? "Save changes" : "Issue codes"}
        </Button>
        <Button size="sm" variant="secondary" onClick={onClose}>
          Cancel
        </Button>

        {existing && (
          <div className="ml-auto flex items-center gap-2">
            {confirmRevoke ? (
              <>
                <span className="text-[11.5px] text-ink-3">
                  Revoke {existing.code}?
                </span>
                <Button
                  size="sm"
                  variant="danger"
                  icon="x"
                  onClick={() => {
                    dispatch({ type: "revokePromo", id: p.id });
                    onClose();
                  }}
                >
                  Revoke
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmRevoke(false)}>
                  Keep
                </Button>
              </>
            ) : (
              <Button size="sm" variant="danger" icon="x" onClick={() => setConfirmRevoke(true)}>
                Revoke
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-ink-4">
        {label}
      </span>
      {children}
      {error && <span className="mt-1 block text-[11px] text-danger">{error}</span>}
    </label>
  );
}
