// Observers shared by the consumer tests of this directory.

import { RemoteObject } from "../../../../src/remote/consumer/remote-object.ts";
import { instancesOf } from "../../../support/fixtures.ts";

/** Every remote object bound while the importing test file runs, weakly. */
export const remoteObjects = instancesOf(RemoteObject, "hold");
