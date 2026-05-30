import {fireEvent, render, screen} from '@testing-library/react';
import {axe} from 'jest-axe';
import * as React from 'react';
import {centerStoryContentsOn} from '../../../../../dialogs/story-contents';
import {useStoriesContext} from '../../../../../store/stories';
import {
	FakeStateProvider,
	FakeStateProviderProps
} from '../../../../../test-util';
import {StoryContentsButton} from '../story-contents-button';

const TestStoryContentsButton: React.FC<{
	setCenter?: (point: {left: number; top: number}) => void;
}> = ({setCenter = jest.fn()}) => {
	const {stories} = useStoriesContext();

	return <StoryContentsButton setCenter={setCenter} story={stories[0]} />;
};

describe('<StoryContentsButton>', () => {
	function renderComponent(
		contexts?: FakeStateProviderProps,
		setCenter?: (point: {left: number; top: number}) => void
	) {
		return render(
			<FakeStateProvider {...contexts}>
				<TestStoryContentsButton setCenter={setCenter} />
			</FakeStateProvider>
		);
	}

	it('opens the story contents dialog when clicked', () => {
		renderComponent();
		fireEvent.click(screen.getByText('routes.storyEdit.toolbar.storyContents'));
		expect(
			screen.getByText('dialogs.storyContents.title')
		).toBeInTheDocument();
	});

	it('registers the setCenter callback so the dialog can re-center the map', () => {
		const setCenter = jest.fn();

		renderComponent(undefined, setCenter);
		centerStoryContentsOn({left: 100, top: 200});
		expect(setCenter).toHaveBeenCalledWith({left: 100, top: 200});
	});

	it('is accessible', async () => {
		const {container} = renderComponent();

		expect(await axe(container)).toHaveNoViolations();
	});
});
