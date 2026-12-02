// Links for Chord's layers: a host's end of a link (handshake, codec, checks, heartbeat and in-order handling), the
// message type, parts with their limits and compression, and errors in messages.

export { Channel, type ChannelHandler } from "./channel.ts";
export { binaryCodec } from "./codecs/binary.ts";
export { describeMessage, textCodec } from "./codecs/text.ts";
export type { Link } from "./link.ts";
export { errorFromWire, wireError } from "./protocol/errors.ts";
export {
	type BoundEntry,
	CHAIN,
	type Codec,
	type ConsumerMessage,
	checkMessage,
	type FailedMember,
	type Message,
	NO_RETIRED,
	type OriginMessage,
	originOf,
	type ProviderMessage,
	RETRY_HOPS,
	type StateEntry,
	type WireAddress,
	type WireEvent,
} from "./protocol/message.ts";
export {
	type Compression,
	DeflatedPart,
	inflateAsync,
	type Limits,
	linkLimits,
	openPart,
	originPart,
	oversized,
	type Part,
	type PartLimits,
} from "./protocol/part.ts";
export { jsonPart, parsePart, parsePayload, payloadPart } from "./protocol/values.ts";
