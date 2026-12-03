import { describe, expect, it, vi } from "vitest";
import { InstanceFollowers } from "../../../../src/host/reference/reference/instance-followers.ts";
import { expectCollected } from "../../../support/observation.ts";

describe("the followers of a binding's instance", () => {
	it("are told of another live instance, not of the one they were told of, nor of none", () => {
		const followers = new InstanceFollowers();
		const moved = vi.fn();
		followers.follow(moved, undefined);
		const first = {};
		followers.told(first);
		followers.told(first);
		followers.told(undefined);
		expect(moved).toHaveBeenCalledTimes(1);
		followers.told({});
		expect(moved).toHaveBeenCalledTimes(2);
	});

	it("count the instance live when the first follows as told", () => {
		const followers = new InstanceFollowers();
		const live = {};
		const moved = vi.fn();
		followers.follow(moved, live);
		followers.told(live);
		expect(moved).not.toHaveBeenCalled();
	});

	it("stop being told once released", () => {
		const followers = new InstanceFollowers();
		const moved = vi.fn();
		followers.follow(moved, undefined)();
		followers.told({});
		expect(moved).not.toHaveBeenCalled();
	});

	it("keep nothing of an instance they were told of (held weakly)", async () => {
		const followers = new InstanceFollowers();
		followers.follow(() => {}, undefined);
		const ref = (() => {
			const instance = {};
			followers.told(instance);
			return new WeakRef(instance);
		})();
		await expectCollected(ref);
	});
});
