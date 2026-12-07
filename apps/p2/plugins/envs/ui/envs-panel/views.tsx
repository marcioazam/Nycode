import { ChevronIcon, LockIcon } from "@p2/app/v1/web";
import type { EnvSummary, EnvUser } from "../../contract.ts";
import { plural, uptime, type VmState } from "./drafts.ts";

/** A VM state dot and word, for list rows. */
function VmLabel({ vm, tested }: { vm: VmState | undefined; tested: boolean }) {
	const text =
		vm === undefined ? (tested ? "…" : "not tested") : vm.state === "stopped" && !tested ? "not tested" : vm.state;
	return (
		<>
			<span className={`vm-dot ${vm?.state ?? ""}`} />
			{text}
		</>
	);
}

/** A sandbox's VM on its detail screen. */
export function VmStatus({ vm, host }: { vm: VmState | undefined; host: string }) {
	if (!vm) return <p className="notice">Reading the VM's state on {host}…</p>;
	if (vm.state === "unknown") return <p className="notice error">VM state unknown: {vm.error}</p>;
	if (vm.state === "stopped")
		return (
			<div className="notice env-test">
				<p>
					<strong>Stopped</strong> · on {host}
				</p>
			</div>
		);
	return (
		<div className="notice env-test">
			<p>
				<strong>Running</strong> · up {uptime(vm.startedAt)} · on {host}
			</p>
			<p className="muted small">
				{plural(vm.cpus, "CPU")} · {vm.memoryMb} MB
			</p>
			{!vm.current && <p className="small">⚠ Changes apply when the VM next starts.</p>}
		</div>
	);
}

/** The sessions using an environment (archived ones too), each opening its session. */
export function UsersList({ users, onOpen }: { users: readonly EnvUser[]; onOpen: (user: EnvUser) => void }) {
	return (
		<div className="list env-users">
			<span className="label">Used by {plural(users.length, "session")}</span>
			{users.map((user) => (
				<button type="button" key={user.id} className="row-button" onClick={() => onOpen(user)}>
					<span>{user.title || "Untitled"}</span>
					{user.archived && <small className="row-value">archived</small>}
					<ChevronIcon />
				</button>
			))}
		</div>
	);
}

export function SandboxRow({
	env,
	vm,
	indented,
	onOpen,
}: {
	env: EnvSummary;
	vm: VmState | undefined;
	indented: boolean;
	onOpen: () => void;
}) {
	return (
		<button type="button" className={`row-button ${indented ? "env-sandbox" : ""}`} onClick={onOpen}>
			<span>
				<LockIcon /> <strong>{env.name}</strong>
			</span>
			<small className="row-value">
				<VmLabel vm={vm} tested={env.test !== undefined} /> · {plural(env.sessions, "session")}
			</small>
			<ChevronIcon />
		</button>
	);
}
