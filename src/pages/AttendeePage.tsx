import { useState } from "react";
import { useProposals } from "../context/proposalStore";
import { formatDates } from "../lib/dates";
import Icon from "../components/Icon";
import { Badge, Button, Card, EmptyState, ScreenHeader } from "../components/ui";

export default function AttendeePage() {
  const { proposals, dispatch } = useProposals();
  const [usedIds, setUsedIds] = useState<string[]>([]);

  const withPromo = proposals.filter((p) => p.promo);

  function applyPromo(id: string) {
    dispatch({ type: "redeemPromo", id });
    setUsedIds((prev) => [...prev, id]);
  }

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <ScreenHeader
        title="Notifications"
        subtitle={
          withPromo.length
            ? `${withPromo.length} event offer${withPromo.length === 1 ? "" : "s"}`
            : "Grab app"
        }
      />

      <div className="flex-1 space-y-3 px-4 py-4">
        {withPromo.length === 0 && (
          <Card>
            <EmptyState icon="bell" title="No event promos yet">
              In the demo: approve a proposal as <b>Grab team</b>, then claim the codes as
              the <b>Organizer</b>. The promo lands here.
            </EmptyState>
          </Card>
        )}

        {withPromo.map((p) => {
          const used = usedIds.includes(p.id);
          return (
            <Card key={p.id} className="animate-rise overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-white">
                  <Icon name="handshake" size={14} />
                </span>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-3">
                  Grab · Event promo
                </p>
                <span className="ml-auto">
                  <Badge tone="brand">New</Badge>
                </span>
              </div>

              <div className="p-3.5">
                <p className="text-sm font-bold leading-snug text-ink">
                  {p.eventName} is coming up
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-ink-3">
                  <Icon name="calendar" size={12} />
                  {formatDates(p.date, p.endDate)}
                  <span className="text-ink-4">·</span>
                  <Icon name="location" size={12} />
                  <span className="truncate">{p.location}</span>
                </p>

                <div className="mt-3 rounded-xl border-2 border-dashed border-brand-line bg-brand-soft py-3.5 text-center">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-ink-3">
                    Ride there with Grab
                  </p>
                  <p className="tnum mt-1 text-xl font-extrabold tracking-[0.15em] text-brand-dark">
                    {p.promo!.code}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-2">{p.promo!.discount}</p>
                </div>

                <Button
                  block
                  className="mt-3"
                  onClick={() => applyPromo(p.id)}
                  disabled={used}
                  icon={used ? "check" : "car"}
                  variant={used ? "secondary" : "primary"}
                >
                  {used ? "Applied to your ride" : "Book a ride with this promo"}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
