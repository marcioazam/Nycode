import { memo, type ReactNode } from "react";
import styles from "./virtual-list.module.css";

interface RowProps<Item> {
	readonly item: Item;
	readonly id: string;
	readonly last: boolean;
	readonly draw: (item: Item, last: boolean) => ReactNode;
	readonly observe: (element: HTMLDivElement) => () => void;
}

/** One row, its height watched: drawn again only when its item is another object or `last` changes. */
export const Row = memo(function Row<Item>({ item, id, last, draw, observe }: RowProps<Item>) {
	return (
		<div className={styles.row} data-key={id} ref={observe}>
			{draw(item, last)}
		</div>
	);
}) as <Item>(props: RowProps<Item>) => ReactNode;
