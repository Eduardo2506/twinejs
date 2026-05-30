import {Point} from '../../util/geometry';

// The story contents dialog needs to re-center the passage map when the user
// clicks a passage, but the function that does this (`setCenter` from
// `useViewCenter`) lives in the story edit route and is recreated on every
// render. Passing it as a dialog prop would break dialog deduplication and go
// stale. Instead, the toolbar button keeps this module-level reference up to
// date, and the dialog reads from it on demand.

let currentSetCenter: ((value: Point) => void) | undefined;

export function setStoryContentsCenter(setCenter: (value: Point) => void) {
	currentSetCenter = setCenter;
}

export function centerStoryContentsOn(point: Point) {
	currentSetCenter?.(point);
}
