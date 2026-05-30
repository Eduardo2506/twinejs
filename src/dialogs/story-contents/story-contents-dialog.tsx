import {
	IconCheck,
	IconChevronDown,
	IconChevronRight,
	IconCopy,
	IconEye,
	IconFileText,
	IconFlag,
	IconInfoCircle,
	IconPhoto,
	IconPlus,
	IconTag,
	IconTrash,
	IconVariable,
	IconX
} from '@tabler/icons';
import * as React from 'react';
import {useTranslation} from 'react-i18next';
import {DialogCard} from '../../components/container/dialog-card';
import {DialogComponentProps} from '../dialogs.types';
import {
	Passage,
	selectPassage,
	storyPassageTags,
	storyStats,
	storyVariables,
	storyWithId,
	useStoriesContext
} from '../../store/stories';
import {centerStoryContentsOn} from './center-ref';
import {
	IMAGE_ASSET_TAG,
	ImageAsset,
	byteSizeOfDataUrl,
	formatByteSize,
	imageAssetsOf,
	imageSnippetFor,
	readFileAsDataUrl,
	uniqueImageName
} from './image-assets';
import './story-contents.css';

export interface StoryContentsDialogProps extends DialogComponentProps {
	storyId: string;
}

interface TreeSectionProps {
	count?: number;
	icon: React.ReactNode;
	label: string;
}

const TreeSection: React.FC<TreeSectionProps> = props => {
	const {children, count, icon, label} = props;
	const [open, setOpen] = React.useState(true);

	return (
		<div className="story-contents-section">
			<button
				type="button"
				className="story-contents-section-header"
				aria-expanded={open}
				onClick={() => setOpen(value => !value)}
			>
				<span className="story-contents-twisty">
					{open ? <IconChevronDown /> : <IconChevronRight />}
				</span>
				<span className="story-contents-section-icon">{icon}</span>
				<span className="story-contents-section-label">{label}</span>
				{count !== undefined && (
					<span className="story-contents-count">{count}</span>
				)}
			</button>
			{open && <div className="story-contents-section-body">{children}</div>}
		</div>
	);
};

export const StoryContentsDialog: React.FC<StoryContentsDialogProps> = props => {
	const {storyId, ...other} = props;
	const {dispatch, stories} = useStoriesContext();
	const {t} = useTranslation();
	const story = storyWithId(stories, storyId);
	const fileInputRef = React.useRef<HTMLInputElement>(null);
	const [previewImage, setPreviewImage] = React.useState<ImageAsset | null>(
		null
	);
	const [copiedImageId, setCopiedImageId] = React.useState<string | null>(null);
	const copiedTimeoutRef = React.useRef<number | undefined>();

	React.useEffect(() => {
		return () => {
			if (copiedTimeoutRef.current !== undefined) {
				window.clearTimeout(copiedTimeoutRef.current);
			}
		};
	}, []);

	const images = React.useMemo(() => imageAssetsOf(story), [story]);

	// Exclude image-asset passages from the user-facing lists. They're shown in
	// the Images section instead.

	const visiblePassages = React.useMemo(
		() => story.passages.filter(passage => !passage.tags.includes(IMAGE_ASSET_TAG)),
		[story.passages]
	);
	const sortedPassages = React.useMemo(
		() => [...visiblePassages].sort((a, b) => a.name.localeCompare(b.name)),
		[visiblePassages]
	);
	const visibleStory = React.useMemo(
		() => ({...story, passages: visiblePassages}),
		[story, visiblePassages]
	);
	const stats = React.useMemo(() => storyStats(visibleStory), [visibleStory]);
	const tags = React.useMemo(
		() =>
			storyPassageTags(visibleStory).filter(tag => tag !== IMAGE_ASSET_TAG),
		[visibleStory]
	);
	const variables = React.useMemo(
		() => storyVariables(visibleStory),
		[visibleStory]
	);

	const startPassage = story.passages.find(
		passage => passage.id === story.startPassage
	);

	function handleGoToPassage(passage: Passage) {
		centerStoryContentsOn(passage);
		dispatch(selectPassage(story, passage, true));
	}

	function tagCount(tag: string) {
		return visiblePassages.filter(passage => passage.tags.includes(tag)).length;
	}

	async function handleImportImages(event: React.ChangeEvent<HTMLInputElement>) {
		const files = Array.from(event.target.files ?? []);

		// Reset the input so the same files can be re-selected later if needed.

		event.target.value = '';

		// Read all selected files and dispatch a createPassage action per image.
		// We use the current story state for each one so name dedup works correctly
		// across multiple files in one batch.

		let currentStory = story;

		for (const file of files) {
			if (!file.type.startsWith('image/')) {
				continue;
			}

			try {
				const dataUrl = await readFileAsDataUrl(file);
				const name = uniqueImageName(currentStory, file.name);

				dispatch({
					type: 'createPassage',
					storyId: story.id,
					props: {
						name,
						text: dataUrl,
						tags: [IMAGE_ASSET_TAG],
						// Tuck them far away from the normal passage area so they don't
						// clutter the map. Users can still find them by scrolling but the
						// main canvas stays clean.
						left: -10000,
						top: -10000,
						width: 100,
						height: 100
					}
				});

				// Mirror the dispatched change locally so the next iteration's name
				// dedup sees this image as already existing.

				currentStory = {
					...currentStory,
					passages: [
						...currentStory.passages,
						{
							id: `pending-${name}`,
							story: currentStory.id,
							name,
							text: dataUrl,
							tags: [IMAGE_ASSET_TAG],
							left: -10000,
							top: -10000,
							width: 100,
							height: 100,
							selected: false,
							highlighted: false
						}
					]
				};
			} catch (error) {
				console.error(`Failed to read image "${file.name}":`, error);
			}
		}
	}

	async function handleCopyImageSnippet(image: ImageAsset) {
		const snippet = imageSnippetFor(story.storyFormat, image.name);

		try {
			await navigator.clipboard.writeText(snippet);
		} catch (error) {
			console.error('Failed to copy image snippet to clipboard:', error);
			return;
		}

		setCopiedImageId(image.id);

		if (copiedTimeoutRef.current !== undefined) {
			window.clearTimeout(copiedTimeoutRef.current);
		}

		copiedTimeoutRef.current = window.setTimeout(() => {
			setCopiedImageId(null);
			copiedTimeoutRef.current = undefined;
		}, 1500);
	}

	function handleDeleteImage(image: ImageAsset) {
		if (previewImage?.id === image.id) {
			setPreviewImage(null);
		}

		dispatch({
			type: 'deletePassage',
			storyId: story.id,
			passageId: image.id
		});
	}

	return (
		<DialogCard
			{...other}
			className="story-contents-dialog"
			headerLabel={t('dialogs.storyContents.title')}
			maximizable
		>
			<div className="story-contents">
				<TreeSection
					icon={<IconInfoCircle />}
					label={t('dialogs.storyContents.metadata')}
				>
					<dl className="story-contents-metadata">
						<dt>{t('dialogs.storyContents.name')}</dt>
						<dd>{story.name}</dd>
						<dt>{t('dialogs.storyContents.format')}</dt>
						<dd>
							{story.storyFormat} {story.storyFormatVersion}
						</dd>
						<dt>{t('dialogs.storyContents.startPassage')}</dt>
						<dd>{startPassage ? startPassage.name : '—'}</dd>
						<dt>{t('dialogs.storyContents.passageCount')}</dt>
						<dd>{stats.passages}</dd>
						<dt>{t('dialogs.storyContents.wordCount')}</dt>
						<dd>{stats.words}</dd>
					</dl>
				</TreeSection>
				<TreeSection
					count={sortedPassages.length}
					icon={<IconFileText />}
					label={t('dialogs.storyContents.passagesLabel')}
				>
					{sortedPassages.map(passage => (
						<button
							key={passage.id}
							type="button"
							className="story-contents-row story-contents-row-button"
							onClick={() => handleGoToPassage(passage)}
						>
							<span className="story-contents-row-icon">
								{passage.id === story.startPassage ? (
									<IconFlag />
								) : (
									<IconFileText />
								)}
							</span>
							<span className="story-contents-row-label">{passage.name}</span>
							{passage.id === story.startPassage && (
								<span className="story-contents-tag-chip">
									{t('dialogs.storyContents.start')}
								</span>
							)}
						</button>
					))}
				</TreeSection>
				<TreeSection
					count={images.length}
					icon={<IconPhoto />}
					label={t('dialogs.storyContents.imagesLabel')}
				>
					<div className="story-contents-images-toolbar">
						<button
							type="button"
							className="story-contents-import-button"
							onClick={() => fileInputRef.current?.click()}
						>
							<IconPlus />
							<span>{t('dialogs.storyContents.importImages')}</span>
						</button>
						<input
							ref={fileInputRef}
							type="file"
							accept="image/*"
							multiple
							hidden
							onChange={handleImportImages}
						/>
					</div>
					{images.length === 0 ? (
						<p className="story-contents-empty">
							{t('dialogs.storyContents.noImages')}
						</p>
					) : (
						<ul className="story-contents-image-list">
							{images.map(image => (
								<li key={image.id} className="story-contents-image-row">
									<span className="story-contents-row-icon">
										<IconPhoto />
									</span>
									<span
										className="story-contents-image-name"
										title={image.name}
									>
										{image.name}
									</span>
									<span className="story-contents-image-size">
										{formatByteSize(byteSizeOfDataUrl(image.dataUrl))}
									</span>
									<button
										type="button"
										className="story-contents-image-action"
										aria-label={t('dialogs.storyContents.previewImage')}
										title={t('dialogs.storyContents.previewImage')}
										onClick={() => setPreviewImage(image)}
									>
										<IconEye />
									</button>
									<button
										type="button"
										className="story-contents-image-action"
										aria-label={t('dialogs.storyContents.copyCode')}
										title={t('dialogs.storyContents.copyCode')}
										onClick={() => handleCopyImageSnippet(image)}
									>
										{copiedImageId === image.id ? (
											<IconCheck />
										) : (
											<IconCopy />
										)}
									</button>
									<button
										type="button"
										className="story-contents-image-action story-contents-image-action-danger"
										aria-label={t('common.delete')}
										title={t('common.delete')}
										onClick={() => handleDeleteImage(image)}
									>
										<IconTrash />
									</button>
								</li>
							))}
						</ul>
					)}
				</TreeSection>
				<TreeSection
					count={tags.length}
					icon={<IconTag />}
					label={t('dialogs.storyContents.tagsLabel')}
				>
					{tags.length === 0 ? (
						<p className="story-contents-empty">
							{t('dialogs.storyContents.noTags')}
						</p>
					) : (
						tags.map(tag => (
							<div key={tag} className="story-contents-row">
								<span className="story-contents-row-icon">
									<IconTag />
								</span>
								<span className="story-contents-row-label">{tag}</span>
								<span className="story-contents-count">{tagCount(tag)}</span>
							</div>
						))
					)}
				</TreeSection>
				<TreeSection
					count={variables.length}
					icon={<IconVariable />}
					label={t('dialogs.storyContents.variablesLabel')}
				>
					{variables.length === 0 ? (
						<p className="story-contents-empty">
							{t('dialogs.storyContents.noVariables')}
						</p>
					) : (
						variables.map(variable => (
							<div key={variable.name} className="story-contents-row">
								<span className="story-contents-row-icon">
									<IconVariable />
								</span>
								<span className="story-contents-row-label">
									{variable.name}
								</span>
								<span className="story-contents-count">{variable.count}</span>
							</div>
						))
					)}
				</TreeSection>
			</div>
			{previewImage && (
				<div
					className="story-contents-image-preview"
					role="dialog"
					aria-label={previewImage.name}
					onClick={() => setPreviewImage(null)}
				>
					<button
						type="button"
						className="story-contents-image-preview-close"
						aria-label={t('common.close')}
						onClick={event => {
							event.stopPropagation();
							setPreviewImage(null);
						}}
					>
						<IconX />
					</button>
					<img
						src={previewImage.dataUrl}
						alt={previewImage.name}
						onClick={event => event.stopPropagation()}
					/>
					<div
						className="story-contents-image-preview-name"
						onClick={event => event.stopPropagation()}
					>
						{previewImage.name}
					</div>
				</div>
			)}
		</DialogCard>
	);
};
