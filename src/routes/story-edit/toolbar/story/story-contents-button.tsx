import {IconList} from '@tabler/icons';
import * as React from 'react';
import {useTranslation} from 'react-i18next';
import {IconButton} from '../../../../components/control/icon-button';
import {openStoryContentsDialog, useDialogsContext} from '../../../../dialogs';
import {setStoryContentsCenter} from '../../../../dialogs/story-contents';
import {Story} from '../../../../store/stories';
import {Point} from '../../../../util/geometry';

export interface StoryContentsButtonProps {
	setCenter: (value: Point) => void;
	story: Story;
}

export const StoryContentsButton: React.FC<StoryContentsButtonProps> = props => {
	const {setCenter, story} = props;
	const {dispatch} = useDialogsContext();
	const {t} = useTranslation();

	// The dialog calls setCenter through a shared ref rather than receiving it as
	// a prop. This keeps the dialog's props stable (just the story ID), so it can
	// be deduplicated and the map can be re-centered even after the dialog opens.

	React.useEffect(() => {
		setStoryContentsCenter(setCenter);
	}, [setCenter]);

	return (
		<IconButton
			icon={<IconList />}
			label={t('routes.storyEdit.toolbar.storyContents')}
			onClick={() => dispatch(openStoryContentsDialog(story.id))}
		/>
	);
};
