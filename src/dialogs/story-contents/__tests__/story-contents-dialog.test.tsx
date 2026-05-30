import {act, fireEvent, render, screen} from '@testing-library/react';
import {axe} from 'jest-axe';
import * as React from 'react';
import {useStoriesContext} from '../../../store/stories';
import {
	FakeStateProvider,
	FakeStateProviderProps,
	fakeStory
} from '../../../test-util';
import {IMAGE_ASSET_TAG} from '../image-assets';
import {
	StoryContentsDialog,
	StoryContentsDialogProps
} from '../story-contents-dialog';

const TestStoryContentsDialog: React.FC<
	Partial<StoryContentsDialogProps>
> = props => {
	const {stories} = useStoriesContext();

	return (
		<StoryContentsDialog
			collapsed={false}
			onChangeCollapsed={jest.fn()}
			onChangeHighlighted={jest.fn()}
			onChangeMaximized={jest.fn()}
			onChangeProps={jest.fn()}
			onClose={jest.fn()}
			storyId={stories[0].id}
			{...props}
		/>
	);
};

describe('<StoryContentsDialog>', () => {
	function renderComponent(
		context?: FakeStateProviderProps,
		props?: Partial<StoryContentsDialogProps>
	) {
		return render(
			<FakeStateProvider {...context}>
				<TestStoryContentsDialog {...props} />
			</FakeStateProvider>
		);
	}

	it("displays the story's name in the metadata section", () => {
		const story = fakeStory(1);

		story.name = 'My Cool Story';
		renderComponent({stories: [story]});
		expect(screen.getByText('My Cool Story')).toBeInTheDocument();
	});

	it('lists every non-image passage in the passages section', () => {
		const story = fakeStory(2);

		story.passages[0].name = 'Visible Passage A';
		story.passages[1].name = 'Visible Passage B';
		renderComponent({stories: [story]});
		expect(
			screen.getByRole('button', {name: /Visible Passage A/})
		).toBeInTheDocument();
		expect(
			screen.getByRole('button', {name: /Visible Passage B/})
		).toBeInTheDocument();
	});

	it('excludes image-asset passages from the passages section', () => {
		const story = fakeStory(2);

		story.passages[0].name = 'Real Passage';
		story.passages[1].name = 'image.png';
		story.passages[1].tags = [IMAGE_ASSET_TAG];
		renderComponent({stories: [story]});
		expect(
			screen.getByRole('button', {name: /Real Passage/})
		).toBeInTheDocument();
		expect(
			screen.queryByRole('button', {name: /image\.png/})
		).not.toBeInTheDocument();
	});

	it('marks the start passage with a flag chip', () => {
		const story = fakeStory(1);

		story.passages[0].name = 'Start Here';
		story.startPassage = story.passages[0].id;
		renderComponent({stories: [story]});
		expect(
			screen.getByText('dialogs.storyContents.start')
		).toBeInTheDocument();
	});

	it('lists distinct passage tags', () => {
		const story = fakeStory(2);

		story.passages[0].tags = ['alpha', 'beta'];
		story.passages[1].tags = ['alpha'];
		renderComponent({stories: [story]});
		expect(screen.getByText('alpha')).toBeInTheDocument();
		expect(screen.getByText('beta')).toBeInTheDocument();
	});

	it('shows an empty-state message when no tags are present', () => {
		const story = fakeStory(1);

		story.passages[0].tags = [];
		renderComponent({stories: [story]});
		expect(
			screen.getByText('dialogs.storyContents.noTags')
		).toBeInTheDocument();
	});

	it('lists variables detected in passage text', () => {
		const story = fakeStory(1);

		story.passages[0].text = 'Hello $name and _other';
		renderComponent({stories: [story]});
		expect(screen.getByText('$name')).toBeInTheDocument();
		expect(screen.getByText('_other')).toBeInTheDocument();
	});

	it('shows an empty-state message when no variables are detected', () => {
		const story = fakeStory(1);

		story.passages[0].text = 'No variables here.';
		renderComponent({stories: [story]});
		expect(
			screen.getByText('dialogs.storyContents.noVariables')
		).toBeInTheDocument();
	});

	it('lists every image-asset passage in the Images section', () => {
		const story = fakeStory(2);

		story.passages[0].name = 'normal-passage';
		story.passages[1].name = 'kitten.png';
		story.passages[1].text = 'data:image/png;base64,KITTEN';
		story.passages[1].tags = [IMAGE_ASSET_TAG];
		renderComponent({stories: [story]});
		expect(screen.getByText('kitten.png')).toBeInTheDocument();
	});

	it('shows an empty-state message when no images are imported', () => {
		renderComponent();
		expect(
			screen.getByText('dialogs.storyContents.noImages')
		).toBeInTheDocument();
	});

	it('removes an image from the list when the delete button is clicked', () => {
		const story = fakeStory(2);

		story.passages[0].name = 'normal-passage';
		story.passages[1].name = 'image.png';
		story.passages[1].text = 'data:image/png;base64,XYZ';
		story.passages[1].tags = [IMAGE_ASSET_TAG];
		renderComponent({stories: [story]});
		expect(screen.getByText('image.png')).toBeInTheDocument();
		fireEvent.click(screen.getByLabelText('common.delete'));
		expect(screen.queryByText('image.png')).not.toBeInTheDocument();
	});

	it('opens a preview overlay when an image preview button is clicked', () => {
		const story = fakeStory(2);

		story.passages[0].name = 'normal-passage';
		story.passages[1].name = 'preview-me.png';
		story.passages[1].text = 'data:image/png;base64,PREVIEW';
		story.passages[1].tags = [IMAGE_ASSET_TAG];
		renderComponent({stories: [story]});
		fireEvent.click(
			screen.getByLabelText('dialogs.storyContents.previewImage')
		);
		expect(
			screen.getByRole('dialog', {name: 'preview-me.png'})
		).toBeInTheDocument();
	});

	it('copies a story-format-specific snippet when the copy button is clicked', async () => {
		const writeText = jest.fn().mockResolvedValue(undefined);

		Object.assign(navigator, {clipboard: {writeText}});

		const story = fakeStory(2);

		story.passages[0].name = 'normal-passage';
		story.passages[1].name = 'pic.png';
		story.passages[1].text = 'data:image/png;base64,PIC';
		story.passages[1].tags = [IMAGE_ASSET_TAG];
		story.storyFormat = 'SugarCube';
		renderComponent({stories: [story]});

		await act(async () => {
			fireEvent.click(
				screen.getByLabelText('dialogs.storyContents.copyCode')
			);
			await Promise.resolve();
		});

		expect(writeText).toHaveBeenCalledWith(
			`<img @src="Story.get('pic.png').text">`
		);
	});

	it('is accessible', async () => {
		const {container} = renderComponent();

		expect(await axe(container)).toHaveNoViolations();
	});
});
