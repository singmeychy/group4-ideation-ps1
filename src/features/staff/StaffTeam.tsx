import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  createStaffUser,
  deleteStaffUser,
  listStaffUsers,
  updateStaffUser,
  type StaffUser,
} from "@/features/staff/staffUsersApi";
import { ApiError, isOffline } from "@/shared/api/api";
import Icon, { type IconName } from "@/shared/ui/Icon";
import { inputClass } from "@/shared/ui/styles";
import { Avatar, Badge, Button, Card } from "@/shared/ui/ui";
import { cn } from "@/shared/ui/cn";

type RoleFilter = "all" | "super_admin" | "admin" | "active" | "pending";

const FILTERS: { id: RoleFilter; label: string }[] = [
  { id: "all", label: "All users" },
  { id: "super_admin", label: "Super Admin" },
  { id: "admin", label: "Admin" },
  { id: "active", label: "Active" },
  { id: "pending", label: "Not signed in yet" },
];

const PAGE_SIZE = 8;

const JOB_TITLES = [
  "Partnership reviewer",
  "Partnership manager",
  "Marketing operations",
  "Finance & approvals",
  "Legal & agreements",
  "Event operations",
] as const;

function errorMessage(err: unknown): string {
  if (isOffline(err)) return "Cannot reach the server. Is the API running?";
  if (err instanceof ApiError) return err.message;
  return "Something went wrong. Try again.";
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function serialCode(index: number): string {
  return `GR-${String(index + 1).padStart(3, "0")}`;
}

export default function StaffTeam({ currentEmail }: { currentEmail: string }) {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [viewing, setViewing] = useState<{ user: StaffUser; code: string } | null>(
    null,
  );
  const [menu, setMenu] = useState<{
    user: StaffUser;
    code: string;
    top: number;
    right: number;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refresh(silent = false) {
    setListError(null);
    if (silent) setReloading(true);
    try {
      setUsers(await listStaffUsers());
    } catch (err) {
      setListError(errorMessage(err));
    } finally {
      setLoading(false);
      setReloading(false);
    }
  }

  useEffect(() => {
    void refresh(false);
  }, []);

  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [filterOpen]);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu]);

  const indexed = useMemo(
    () => users.map((user, idx) => ({ user, code: serialCode(idx) })),
    [users],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indexed.filter(({ user, code }) => {
      if (filter === "super_admin" && user.staffRole !== "super_admin") {
        return false;
      }
      if (filter === "admin" && user.staffRole !== "admin") return false;
      if (filter === "active" && !user.lastActiveAt) return false;
      if (filter === "pending" && user.lastActiveAt) return false;
      if (!q) return true;
      return [user.name, user.email, user.title, code]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [indexed, query, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = showAll
    ? filtered
    : filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const startEntry =
    filtered.length === 0
      ? 0
      : showAll
        ? 1
        : (safePage - 1) * PAGE_SIZE + 1;
  const endEntry =
    filtered.length === 0
      ? 0
      : showAll
        ? filtered.length
        : Math.min(safePage * PAGE_SIZE, filtered.length);

  const isUserActive = (u: StaffUser) =>
    Boolean(u.lastActiveAt) ||
    u.email.toLowerCase() === currentEmail.toLowerCase();

  const activeCount = users.filter(isUserActive).length;
  const adminUsers = users.filter((u) => u.staffRole !== "super_admin");
  const superAdminUser = users.find((u) => u.staffRole === "super_admin");

  const stats: {
    icon: IconName;
    label: string;
    value: number;
    targetFilter: RoleFilter;
  }[] = [
    {
      icon: "users",
      label: "All members",
      value: users.length,
      targetFilter: "all",
    },
    {
      icon: "check-circle",
      label: "Active members",
      value: activeCount,
      targetFilter: "active",
    },
    {
      icon: "users",
      label: "Admins",
      value: adminUsers.length,
      targetFilter: "admin",
    },
    {
      icon: "shield",
      label: "Super Admin",
      value: superAdminUser ? 1 : 0,
      targetFilter: "super_admin",
    },
  ];

  async function handleRemove(user: StaffUser) {
    setBusyId(user.id);
    setListError(null);
    setNotice(null);
    try {
      await deleteStaffUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      if (viewing?.user.id === user.id) setViewing(null);
      setNotice(`Removed ${user.email}.`);
    } catch (err) {
      setListError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: Search, Filter, Reload, Add New User */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="relative min-w-[200px] flex-1 sm:max-w-[300px]">
          <Icon
            name="search"
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-4"
          />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email or ID"
            className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-4 focus:border-brand"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <div ref={filterRef} className="relative">
            <button
              type="button"
              onClick={() => setFilterOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={filterOpen}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors",
                filter !== "all" || filterOpen
                  ? "border-brand bg-brand-soft/50 text-brand-dark"
                  : "border-line bg-surface text-ink-2 hover:border-ink-4",
              )}
            >
              <Icon name="filter" size={14} />
              Filter
              {filter !== "all" && (
                <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-brand" />
              )}
            </button>

            {filterOpen && (
              <div
                role="menu"
                className="animate-rise absolute right-0 top-full z-20 mt-1.5 w-48 rounded-xl border border-line bg-surface p-1 shadow-float"
              >
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={filter === f.id}
                    onClick={() => {
                      setFilter(f.id);
                      setPage(1);
                      setFilterOpen(false);
                    }}
                    className="flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-left text-[12.5px] text-ink-2 hover:bg-canvas"
                  >
                    <span>{f.label}</span>
                    {filter === f.id && (
                      <Icon name="check" size={14} className="text-brand-dark" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={reloading}
            onClick={() => void refresh(true)}
            aria-label="Reload users"
            title="Reload"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-ink-3 transition-colors hover:border-ink-4 hover:text-ink disabled:opacity-50"
          >
            <Icon
              name="refresh"
              size={14}
              className={cn(reloading && "animate-spin")}
            />
          </button>

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setNotice(null);
              setAddOpen(true);
            }}
          >
            + Add New User
          </Button>
        </div>
      </div>

      {/* 4 Summary Cards matching StaffOverview */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => {
              setFilter(s.targetFilter);
              setPage(1);
            }}
            className={cn(
              "rounded-card border bg-surface p-3.5 text-left shadow-soft transition-colors hover:border-brand-line",
              filter === s.targetFilter ? "border-brand-line" : "border-line",
            )}
          >
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-4">
              <Icon name={s.icon} size={13} />
              {s.label}
            </p>
            <p className="tnum mt-1 text-2xl font-medium text-ink">
              {s.value}
            </p>
          </button>
        ))}
      </div>

      {listError && (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] text-danger"
        >
          <Icon name="info" size={14} className="mt-0.5 shrink-0" />
          {listError}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="flex items-start gap-1.5 rounded-lg bg-brand-soft px-3 py-2 text-[12.5px] text-brand-dark"
        >
          <Icon name="check" size={14} className="mt-0.5 shrink-0" />
          {notice}
        </p>
      )}

      {/* Users Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-canvas/70 text-[12px] font-medium text-ink-4">
                <th className="px-4 py-3 font-medium">SL.no</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Last Activity</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-[13px]">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-ink-4"
                  >
                    Loading Grab team accounts…
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-ink-4"
                  >
                    No matching users found.
                  </td>
                </tr>
              ) : (
                visible.map(({ user, code }) => {
                  const isSelf =
                    user.email.toLowerCase() === currentEmail.toLowerCase();
                  const isSuper = user.staffRole === "super_admin";
                  const isActive = isUserActive(user);
                  const working = busyId === user.id;

                  return (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-canvas/50"
                    >
                      <td className="tnum whitespace-nowrap px-4 py-3 text-[12.5px] font-medium text-ink-2">
                        {code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={user.name} size={34} />
                          <div className="min-w-0 leading-tight">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-medium text-ink">
                                {user.name}
                              </span>
                              {isSelf && (
                                <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-white">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[12px] text-ink-4">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-2">
                          {isSuper ? "Super Admin" : "Admin"}
                        </p>
                        <p className="text-[11.5px] text-ink-4">{user.title}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-soft px-2 py-0.5 text-[12px] font-medium text-brand-dark">
                            <span className="h-2.5 w-0.5 rounded-full bg-brand" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-warn-soft px-2 py-0.5 text-[12px] font-medium text-warn">
                            <span className="h-2.5 w-0.5 rounded-full bg-warn" />
                            Not signed in
                          </span>
                        )}
                      </td>
                      <td className="tnum whitespace-nowrap px-4 py-3 text-[12.5px] text-ink-3">
                        {formatDateTime(user.lastActiveAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={working}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (menu?.user.id === user.id) {
                              setMenu(null);
                              return;
                            }
                            const rect = e.currentTarget.getBoundingClientRect();
                            const menuHeight = !isSuper && !isSelf ? 116 : 80;
                            const openAbove =
                              rect.bottom + menuHeight + 12 > window.innerHeight;
                            setMenu({
                              user,
                              code,
                              top: openAbove
                                ? rect.top - menuHeight - 6
                                : rect.bottom + 4,
                              right: window.innerWidth - rect.right,
                            });
                          }}
                          aria-label={`Actions for ${user.name}`}
                          aria-haspopup="menu"
                          aria-expanded={menu?.user.id === user.id}
                          className="inline-grid h-8 w-8 place-items-center rounded-lg text-ink-4 transition-colors hover:bg-canvas hover:text-ink disabled:opacity-50"
                        >
                          <span className="text-[16px] leading-none">⋮</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-[12.5px]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={showAll || safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="grid h-7 w-7 place-items-center rounded-md text-ink-3 hover:bg-canvas disabled:opacity-40"
            >
              <Icon name="arrow-left" size={14} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setShowAll(false);
                  setPage(n);
                }}
                className={cn(
                  "tnum grid h-7 min-w-7 place-items-center rounded-md px-2 text-[12px] font-medium transition-colors",
                  !showAll && safePage === n
                    ? "bg-canvas text-ink"
                    : "text-ink-4 hover:bg-canvas hover:text-ink-2",
                )}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              disabled={showAll || safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="grid h-7 w-7 place-items-center rounded-md text-ink-3 hover:bg-canvas disabled:opacity-40"
            >
              <Icon name="arrow-right" size={14} />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="tnum text-ink-4">
              Showing {startEntry} to {endEntry} of {filtered.length} entries
            </span>
            {filtered.length > PAGE_SIZE && (
              <button
                type="button"
                onClick={() => setShowAll((s) => !s)}
                className="font-medium text-ink hover:underline"
              >
                {showAll ? "Paginate" : "Show All"}
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Fixed-position Row Actions Menu (never clipped by table scroll) */}
      {menu && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{ top: menu.top, right: menu.right }}
          className="animate-rise fixed z-50 w-40 rounded-xl border border-line bg-surface p-1 text-left shadow-float"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menu;
              setMenu(null);
              setViewing({ user: target.user, code: target.code });
            }}
            className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-[12.5px] text-ink-2 hover:bg-canvas"
          >
            <Icon name="info" size={14} />
            View details
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = menu.user;
              setMenu(null);
              setNotice(null);
              setEditing(target);
            }}
            className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-[12.5px] text-ink-2 hover:bg-canvas"
          >
            <Icon name="pen" size={14} />
            Edit user
          </button>
          {menu.user.staffRole !== "super_admin" &&
            menu.user.email.toLowerCase() !== currentEmail.toLowerCase() && (
              <button
                type="button"
                role="menuitem"
                disabled={busyId === menu.user.id}
                onClick={() => {
                  const target = menu.user;
                  setMenu(null);
                  void handleRemove(target);
                }}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-[12.5px] text-danger hover:bg-danger-soft"
              >
                <Icon name="x" size={14} />
                Remove user
              </button>
            )}
        </div>
      )}

      {/* Add New User Modal (Admin only — single Super Admin enforced) */}
      {addOpen && (
        <AddUserModal
          onClose={() => setAddOpen(false)}
          onCreated={(created) => {
            setUsers((prev) => [...prev, created]);
            setAddOpen(false);
            setNotice(`Created Admin account for ${created.email}.`);
          }}
        />
      )}

      {/* Edit User Modal */}
      {editing && (
        <EditUserModal
          user={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setUsers((prev) =>
              prev.map((u) => (u.id === updated.id ? updated : u)),
            );
            setViewing((cur) =>
              cur?.user.id === updated.id ? { ...cur, user: updated } : cur,
            );
            setEditing(null);
            setNotice(`Updated ${updated.name} (${updated.email}).`);
          }}
        />
      )}

      {/* View User Details Modal */}
      {viewing && (
        <ViewUserModal
          user={viewing.user}
          code={viewing.code}
          isSelf={
            viewing.user.email.toLowerCase() === currentEmail.toLowerCase()
          }
          busy={busyId === viewing.user.id}
          onClose={() => setViewing(null)}
          onEdit={() => {
            const target = viewing.user;
            setViewing(null);
            setNotice(null);
            setEditing(target);
          }}
          onRemove={() => void handleRemove(viewing.user)}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------- AddUserModal */

function AddUserModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (user: StaffUser) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState<string>(JOB_TITLES[0]);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setError("Enter the team member's full name.");
      return;
    }
    if (!cleanEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Choose a password of at least 8 characters.");
      return;
    }

    setError(null);
    setCreating(true);
    try {
      const created = await createStaffUser({
        name: cleanName,
        email: cleanEmail,
        password,
        title: title.trim() || undefined,
      });
      onCreated(created);
    } catch (err) {
      setError(errorMessage(err));
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/35 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add New User"
        className="animate-rise w-full max-w-md rounded-card border border-line bg-surface p-5 shadow-float"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-semibold text-ink">Add New User</h3>
            <p className="mt-0.5 text-[12.5px] text-ink-3">
              Create a Grab team Admin account for <code className="text-ink-2">/admin</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 place-items-center rounded-lg text-ink-4 hover:bg-canvas hover:text-ink"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-2">
              Full name
            </span>
            <input
              autoFocus
              value={name}
              placeholder="Sokha Meas"
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-2">
              Email address
            </span>
            <input
              type="email"
              value={email}
              placeholder="name@grab.com"
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-2">
              Job title
            </span>
            <span className="relative block">
              <select
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={cn(inputClass, "appearance-none pr-9")}
              >
                {JOB_TITLES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-4"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-1 flex items-baseline justify-between">
              <span className="text-[12px] font-medium text-ink-2">
                Temporary password
              </span>
              <span className="text-[11px] text-ink-4">
                Must change on first sign-in
              </span>
            </span>
            <span className="relative block">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                placeholder="••••••••"
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                className={cn(inputClass, "pr-10")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-4 hover:bg-canvas hover:text-ink-2"
              >
                <Icon name={showPassword ? "eye-off" : "eye"} size={15} />
              </button>
            </span>
          </label>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas/70 px-3 py-2.5">
            <div>
              <p className="text-[12px] font-medium text-ink-2">Assigned role</p>
              <p className="text-[11px] text-ink-4">
                Only one Super Admin exists; new users are created as Admin.
              </p>
            </div>
            <Badge tone="muted">Admin</Badge>
          </div>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-1.5 rounded-lg bg-danger-soft px-2.5 py-2 text-[12px] text-danger"
            >
              <Icon name="info" size={13} className="mt-px shrink-0" />
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={creating}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={creating}>
              {creating ? "Creating…" : "Create Admin User"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- EditUserModal */

function EditUserModal({
  user,
  onClose,
  onSaved,
}: {
  user: StaffUser;
  onClose: () => void;
  onSaved: (updated: StaffUser) => void;
}) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [title, setTitle] = useState(user.title);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setError("Enter the team member's full name.");
      return;
    }
    if (!cleanEmail.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length > 0 && password.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const updated = await updateStaffUser(user.id, {
        name: cleanName,
        email: cleanEmail,
        title: title.trim() || "Partnership reviewer",
        ...(password ? { password } : {}),
      });
      onSaved(updated);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/35 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Edit ${user.name}`}
        className="animate-rise w-full max-w-md rounded-card border border-line bg-surface p-5 shadow-float"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-semibold text-ink">Edit User</h3>
            <p className="mt-0.5 text-[12.5px] text-ink-3">
              Update account details for {user.name}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 place-items-center rounded-lg text-ink-4 hover:bg-canvas hover:text-ink"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-2">
              Full name
            </span>
            <input
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-2">
              Email address
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-2">
              Job title
            </span>
            <span className="relative block">
              <select
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={cn(inputClass, "appearance-none pr-9")}
              >
                {!JOB_TITLES.includes(title as (typeof JOB_TITLES)[number]) &&
                  title && (
                    <option value={title}>{title}</option>
                  )}
                {JOB_TITLES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-4"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-1 flex items-baseline justify-between">
              <span className="text-[12px] font-medium text-ink-2">
                New temporary password
              </span>
              <span className="text-[11px] text-ink-4">
                Optional · forces change on next sign-in
              </span>
            </span>
            <span className="relative block">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                placeholder="••••••••"
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                className={cn(inputClass, "pr-10")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-4 hover:bg-canvas hover:text-ink-2"
              >
                <Icon name={showPassword ? "eye-off" : "eye"} size={15} />
              </button>
            </span>
          </label>

          {error && (
            <p
              role="alert"
              className="flex items-start gap-1.5 rounded-lg bg-danger-soft px-2.5 py-2 text-[12px] text-danger"
            >
              <Icon name="info" size={13} className="mt-px shrink-0" />
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- ViewUserModal */

function ViewUserModal({
  user,
  code,
  isSelf,
  busy,
  onClose,
  onEdit,
  onRemove,
}: {
  user: StaffUser;
  code: string;
  isSelf: boolean;
  busy: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const isSuper = user.staffRole === "super_admin";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/35 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`User details for ${user.name}`}
        className="animate-rise w-full max-w-md rounded-card border border-line bg-surface p-5 shadow-float"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} size={40} />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-[15px] font-semibold text-ink">
                  {user.name}
                </h3>
                {isSelf && (
                  <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium text-white">
                    You
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-ink-3">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 place-items-center rounded-lg text-ink-4 hover:bg-canvas hover:text-ink"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <dl className="mt-4 divide-y divide-line rounded-xl border border-line bg-canvas/50 text-[12.5px]">
          <DetailRow label="Member ID" value={code} />
          <DetailRow
            label="Role"
            value={isSuper ? "Super Admin" : "Admin"}
          />
          <DetailRow label="Job title" value={user.title} />
          <DetailRow label="Organisation" value={user.org} />
          <DetailRow
            label="Created"
            value={formatDateTime(user.createdAt)}
          />
          <DetailRow
            label="Last activity"
            value={formatDateTime(user.lastActiveAt)}
          />
        </dl>

        <div className="mt-4 flex items-center justify-between gap-2">
          {!isSuper && !isSelf ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={onRemove}
            >
              {busy ? "Removing…" : "Remove user"}
            </Button>
          ) : (
            <span className="text-[11.5px] text-ink-4">
              {isSuper ? "Protected Super Admin account" : ""}
            </span>
          )}
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" icon="pen" onClick={onEdit}>
              Edit
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <dt className="text-ink-4">{label}</dt>
      <dd className="tnum text-right font-medium text-ink-2">{value}</dd>
    </div>
  );
}
