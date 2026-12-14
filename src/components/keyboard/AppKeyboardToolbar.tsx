import { KeyboardToolbar } from 'react-native-keyboard-controller';
import { useTranslation } from 'react-i18next';

export interface AppKeyboardToolbarProps {
	doneText?: string;
	showArrows?: boolean;
	onDone?: () => void;
	offset?: {
		closed?: number;
		opened?: number;
	};
}

const toolbarTheme = {
	light: {
		primary: '#3B82F6',
		disabled: '#6B7280',
		background: '#1F2937',
		ripple: 'rgba(59, 130, 246, 0.15)',
	},
	dark: {
		primary: '#3B82F6',
		disabled: '#6B7280',
		background: '#1F2937',
		ripple: 'rgba(59, 130, 246, 0.15)',
	},
};

export function AppKeyboardToolbar({
	doneText,
	showArrows = true,
	onDone,
	offset,
}: AppKeyboardToolbarProps) {
	const { t } = useTranslation();
	const label = doneText || t('common.done', 'Done');

	return (
		<KeyboardToolbar
			doneText={label}
			showArrows={showArrows}
			theme={toolbarTheme}
			opacity="FF"
			onDoneCallback={onDone}
			offset={offset}
		>
			{showArrows ? <KeyboardToolbar.Prev /> : null}
			{showArrows ? <KeyboardToolbar.Next /> : null}
			<KeyboardToolbar.Done text={label} onPress={onDone} />
		</KeyboardToolbar>
	);
}
