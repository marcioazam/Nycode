// The model web_fetch's `prompt` runs on under experimental.webV2: the cheapest available model of the session model's
// provider (same credentials, so it works wherever the session does), else the session model itself.

interface PricedModel {
	provider: string;
	id: string;
	cost?: { input?: number; output?: number };
}

/** The cheapest same-provider model in `available`, or `current` when none is cheaper. */
export function cheapSibling<M extends PricedModel>(current: M, available: readonly M[]): M {
	const price = (m: M): number => (m.cost?.input ?? 0) + (m.cost?.output ?? 0);
	let best = current;
	for (const model of available) {
		if (model.provider === current.provider && price(model) < price(best)) best = model;
	}
	return best;
}
