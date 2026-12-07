// The chat screen's top bar (title, location, slots, a subagent's crumb) and the footer's model links, plus the bar
// of agents running while the main conversation shows.

import {
	type CommandTarget,
	LockIcon,
	locationLabel,
	MenuIcon,
	type ModelChoice,
	MoreIcon,
	modelName,
	openCommandPage,
	openLayer,
	openSidebar,
	Slot,
	SlotList,
	StarIcon,
	thinkingLevels,
	useOffline,
	useReadable,
} from "@p2/app/v1/web";
import { Fragment } from "react";
import { directoryPickerLayer } from "../../envs/contract.web.tsx";
import type { ResourceSnapshot } from "../../models/store/resources.ts";
import type { Session } from "../../sessions/contract.ts";
import { NycodeDots } from "../../sessions/contract.web.tsx";
import type { Child } from "../../subagents/contract.ts";
import { openMain } from "../../subagents/contract.web.ts";
import { isDefaultChoice } from "../models/model-choice.ts";
import { usePageObjects } from "./hooks.ts";

export function TopBar({
	session,
	child,
	owner = false,
	moving = false,
	onAgentOptions,
}: {
	session?: Session | undefined;
	child?: Child | undefined;
	owner?: boolean;
	/** The session is being moved (a relocation job runs). */
	moving?: boolean;
	/** Opens the viewed subagent's sheet (its actions), as the main conversation's dots open the Session sheet. */
	onAgentOptions?: () => void;
}) {
	const offline = useOffline();
	// Only the owner reads environments (`PageObjects.envs`): guests see the location without the sandbox lock.
	const objects = usePageObjects();
	const envs = useReadable(objects.envs?.envs);
	const sandboxed = envs?.find((env) => env.name === session?.env)?.config.type === "gondolin";
	const lock = sandboxed && (
		<span className="title-lock">
			<LockIcon size={11} />
		</span>
	);
	return (
		<header className="topbar">
			<button type="button" className="icon-button menu sidebar-open" onClick={openSidebar} aria-label="Sessions">
				<MenuIcon />
				<Slot name="menu-badge" />
			</button>
			<SlotList prefix="topbar-start" />
			<div className="title">
				{child ? (
					<>
						<h1>
							<span className="sub-tag">{child.kind === "agent" ? "agent" : "subagent"}</span> {child.name}
						</h1>
						<button type="button" className="crumb" onClick={() => session && openMain(session.id, session.main)}>
							← {session?.title}
						</button>
					</>
				) : (
					<>
						<h1>{session?.title ?? "New session"}</h1>
						{session &&
							(owner ? (
								<button
									type="button"
									className="title-cwd"
									onClick={() => openLayer(directoryPickerLayer(session.env ?? null, session.cwd))}
									{...(sandboxed ? { title: `Sandbox ${session.env}: tools run in its VM` } : {})}
								>
									{moving ? (
										"Moving…"
									) : (
										<>
											{lock}
											{locationLabel(session.env, session.cwd)}
										</>
									)}
								</button>
							) : (
								<p>{locationLabel(session.env, session.cwd)}</p>
							))}
					</>
				)}
			</div>
			{offline && <span className="offline">Offline</span>}
			<Slot name="view-actions" />
			<Slot name="artifact-actions" />
			<Slot name="tree-actions" />
			<Slot name="terminal-actions" />
			<Slot name="workspace-actions" />
			<Slot name="session-options" />
			{onAgentOptions && (
				<button type="button" className="icon-button" aria-label="Subagent options" onClick={onAgentOptions}>
					<MoreIcon />
				</button>
			)}
			<Slot name="session-actions" />
		</header>
	);
}

/**
 * The footer's model links: the model and the thinking level open the command menu's pages for `target` (what the
 * screen shows), and while the two are not the default for new sessions a star saves them as the default. Without a
 * target (a read-only screen) or before the catalog arrived the links are disabled.
 */
export function ModelControls({
	resources,
	choice,
	target,
	onDefault,
}: {
	resources: ResourceSnapshot | undefined;
	choice: ModelChoice | undefined;
	target: CommandTarget | undefined;
	onDefault: (choice: ModelChoice) => void;
}) {
	const name = choice ? modelName(resources, choice.model) : "Choose model";
	// A model without adjustable thinking has no thinking link.
	const level = choice && thinkingLevels(resources, choice.model).length > 1 ? choice.thinkingLevel : undefined;
	const disabled = !resources || !target;
	const described = `${name}${level ? ` · ${level}` : ""}`;
	return (
		<span className="model-controls">
			<button
				type="button"
				className="model-control footer-action"
				aria-label="Model"
				title={name}
				onClick={() => openCommandPage("models", target)}
				disabled={disabled}
			>
				{name}
			</button>
			{level && (
				<>
					<span className="model-separator" aria-hidden="true">
						·
					</span>
					<button
						type="button"
						className="thinking-control footer-action"
						aria-label="Thinking level"
						title={`Thinking: ${level}`}
						onClick={() => openCommandPage("thinking", target)}
						disabled={disabled}
					>
						{level}
					</button>
				</>
			)}
			{!disabled && choice && !isDefaultChoice(resources, choice) && (
				<button
					type="button"
					className="default-control"
					aria-label="Make default for new sessions"
					title={`Make ${described} the default for new sessions`}
					onClick={() => onDefault(choice)}
				>
					<StarIcon size={13} />
				</button>
			)}
		</span>
	);
}

/**
 * The bar above the main conversation's composer while the session's subagents or one-shot agents run: Nycode's dots and
 * their names, each opening its conversation. The main conversation idle shows no wheel, so this says work goes on.
 */
export function RunningAgents({
	agents,
	onOpen,
}: {
	agents: readonly Child[];
	onOpen: (conversation: number) => void;
}) {
	return (
		<div className="composer-wrap subagent-wrap">
			<div className="subagent-bar running-agents">
				<NycodeDots />
				<span className="running-agents-names">
					{agents.length > 1 ? `${agents.length} agents running: ` : "Running: "}
					{agents.map((agent, index) => (
						<Fragment key={agent.conversationId}>
							{index > 0 && ", "}
							<button type="button" className="running-agent" onClick={() => onOpen(agent.conversationId)}>
								{agent.name}
							</button>
						</Fragment>
					))}
				</span>
			</div>
		</div>
	);
}
