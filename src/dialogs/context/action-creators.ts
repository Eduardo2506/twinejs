import {Thunk} from 'react-hook-thunk-reducer';
import {DialogsAction, DialogsState} from '../dialogs.types';
import {PassageEditStack} from '../passage-edit';
import {StoryContentsDialog} from '../story-contents';

/**
 * Opens the story contents dialog, or highlights it if it's already open. This
 * is a thunk (instead of a plain `addDialog` action) so that we can match an
 * existing dialog by story ID alone--the `setCenter` callback passed to the
 * dialog is recreated on every render, so comparing it would always fail and
 * cause a new dialog to be added each time the button is clicked.
 */
export function openStoryContentsDialog(
	storyId: string
): Thunk<DialogsState, DialogsAction> {
	return (dispatch, state) => {
		const existingIndex = state().findIndex(
			dialog =>
				dialog.component === StoryContentsDialog &&
				dialog.props?.storyId === storyId
		);

		if (existingIndex === -1) {
			dispatch({
				type: 'addDialog',
				component: StoryContentsDialog,
				props: {storyId}
			});
		} else {
			dispatch({
				type: 'setDialogCollapsed',
				collapsed: false,
				index: existingIndex
			});
			dispatch({
				type: 'setDialogHighlighted',
				highlighted: true,
				index: existingIndex
			});
		}
	};
}

/**
 * Adds a passage editor dialog, either creating a new stack for it or adding it
 * to the top of an existing one.
 */
export function addPassageEditors(
	storyId: string,
	passageIds: string[],
	editorLimit = 6
): Thunk<DialogsState, DialogsAction> {
	return (dispatch, state) => {
		const currentState = state();
		const passageEditStackIndex = currentState.findIndex(
			({component}) => component === PassageEditStack
		);

		if (passageEditStackIndex !== -1) {
			// Put the passage IDs at the start, ensuring there are no duplicates.

			const existing: string[] =
				currentState[passageEditStackIndex].props?.passageIds ?? [];
			const updatedPassageIds = [
				...passageIds,
				...existing.filter(id => !passageIds.includes(id))
			];

			// Clamp the array length to the editor limit.

			if (updatedPassageIds.length > editorLimit) {
				updatedPassageIds.length = editorLimit;
			}

			dispatch({
				type: 'setDialogProps',
				index: passageEditStackIndex,
				props: {
					...currentState[passageEditStackIndex].props,
					passageIds: updatedPassageIds
				}
			});
		} else {
			// Add a new stack, clamping length.
			const clampedPassageIds = [...passageIds];

			if (clampedPassageIds.length > editorLimit) {
				clampedPassageIds.length = editorLimit;
			}

			dispatch({
				type: 'addDialog',
				component: PassageEditStack,
				props: {
					storyId,
					passageIds: clampedPassageIds
				}
			});
		}
	};
}

export function removePassageEditors(
	passageIds: string[]
): Thunk<DialogsState, DialogsAction> {
	return (dispatch, state) => {
		const currentState = state();
		const passageEditStackIndex = currentState.findIndex(
			({component}) => component === PassageEditStack
		);

		if (passageEditStackIndex === -1) {
			console.warn(
				'Asked to remove a passage editor, but there is no editor stack'
			);
			return;
		}

		const updatedPassageIds = currentState[
			passageEditStackIndex
		].props!.passageIds.filter((id: string) => !passageIds.includes(id));

		if (updatedPassageIds.length === 0) {
			// There are no passages left, so close the stack.
			dispatch({type: 'removeDialog', index: passageEditStackIndex});
		} else {
			dispatch({
				type: 'setDialogProps',
				index: passageEditStackIndex,
				props: {
					...currentState[passageEditStackIndex].props,
					passageIds: updatedPassageIds
				}
			});
		}
	};
}
