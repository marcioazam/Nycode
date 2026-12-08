// What tools made for the person, in the transcript: an artifact's card (with the artifact below it, when the agent
// asked to show it inline), a sent file's. Each tool draws its own (`ToolActivity.Result`); the model places them
// after the turn's answer, or right after their call (`hasResult`, src/web/activity/model.ts).
import type { ImageContent } from "@nycode/ai";
import { type ChatItem, placement, type ToolActivityTable } from "../../model/index.ts";
import { imageSrc } from "../images.ts";
import styles from "./results.module.css";

/** A results row: the cards of its calls, one below the other, at the start side, where the agent's words are. */
export function ResultsView({
	item,
	tools,
}: {
	item: Extract<ChatItem, { type: "results" }>;
	tools: ToolActivityTable;
}) {
	return (
		<div className={styles.results}>
			{item.tools.map((tool) => {
				const Result = tools.get(tool.name)?.Result;
				return Result ? <Result key={tool.id} tool={tool} inline={placement(tool, tools) === "inline"} /> : null;
			})}
		</div>
	);
}

/**
 * The pictures a person's message came with, above its text: each whole (never cropped, never enlarged). One alone is
 * large; several are a row of the same height that wraps, each as wide as its shape makes it.
 */
export function MessageImages({ images }: { images: readonly ImageContent[] }) {
	return (
		<div className={styles.pictures} data-several={images.length > 1 ? "" : undefined}>
			{images.map((image, index) => (
				// The pictures of a message do not change: their places are their keys.
				// biome-ignore lint/suspicious/noArrayIndexKey: see above.
				<img key={index} className={styles.picture} src={imageSrc(image)} alt="Attached" loading="lazy" />
			))}
		</div>
	);
}
