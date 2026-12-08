import { useProposals } from "../context/proposalStore";
import Icon from "./Icon";
import { Card, EmptyState, Meter, SectionTitle } from "./ui";

/** Promo performance for every approved partnership. */
export default function StaffPromos() {
  const { proposals } = useProposals();
  const live = proposals.filter((p) => p.promo);

  const issued = live.reduce((n, p) => n + p.promo!.quantity, 0);
  const redeemed = live.reduce((n, p) => n + p.promo!.redeemed, 0);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">Promos</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">
          Codes claimed by organizers and used by their guests.
        </p>
      </div>

      {live.length === 0 ? (
        <Card>
          <EmptyState icon="ticket" title="No promo codes yet">
            Approve a proposal, then the organizer claims their codes. Redemptions
            appear here.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Card className="p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-ink-4">
                Campaigns live
              </p>
              <p className="tnum mt-1 text-2xl font-bold text-ink">{live.length}</p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-ink-4">
                Codes issued
              </p>
              <p className="tnum mt-1 text-2xl font-bold text-ink">
                {issued.toLocaleString()}
              </p>
            </Card>
            <Card className="col-span-2 p-3.5 lg:col-span-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-ink-4">
                Redeemed
              </p>
              <p className="tnum mt-1 text-2xl font-bold text-brand-dark">
                {redeemed.toLocaleString()}
              </p>
            </Card>
          </div>

          <section>
            <SectionTitle>By event</SectionTitle>
            <Card className="divide-y divide-line">
              {live.map((p) => {
                const promo = p.promo!;
                const pct = (promo.redeemed / promo.quantity) * 100;
                return (
                  <div key={p.id} className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink">{p.eventName}</p>
                      <p className="tnum flex items-center gap-1.5 text-[11.5px] text-ink-3">
                        <Icon name="tag" size={12} />
                        {promo.code}
                        <span className="text-ink-4">·</span>
                        {promo.discount}
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <Meter value={pct} className="flex-1" />
                      <p className="tnum shrink-0 text-[11.5px] text-ink-2">
                        {promo.redeemed.toLocaleString()} /{" "}
                        {promo.quantity.toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </Card>
          </section>
        </>
      )}
    </div>
  );
}
