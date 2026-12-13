// highlight.js 11 ships types for `highlight.js` and `highlight.js/lib/languages/*`, but not for the `lib/core`
// subpath its exports map offers. Only that missing module is declared here; a second declaration of a module the
// package already types would merge with the shipped one and the winner would depend on file order.

declare module "highlight.js/lib/core" {
	import type { HLJSApi } from "highlight.js";
	const hljs: HLJSApi;
	export default hljs;
}
