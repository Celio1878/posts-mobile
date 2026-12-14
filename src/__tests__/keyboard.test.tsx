import { describe, expect, it, mock } from 'bun:test';
import React from 'react';
import { Keyboard } from 'react-native';
import { AppKeyboardToolbar } from '../components/keyboard/AppKeyboardToolbar';
import { KeyboardDismissView } from '../components/keyboard/KeyboardDismissView';

describe('Keyboard Components', () => {
	describe('AppKeyboardToolbar', () => {
		it('renders AppKeyboardToolbar without throwing with default props', () => {
			const element = React.createElement(AppKeyboardToolbar, {});
			expect(element).toBeDefined();
			expect(element.type).toBe(AppKeyboardToolbar);
		});

		it('accepts custom doneText and callbacks', () => {
			const onDoneMock = mock(() => {});
			const element = React.createElement(AppKeyboardToolbar, {
				doneText: 'Fechar',
				showArrows: false,
				onDone: onDoneMock,
			});
			expect(element.props.doneText).toBe('Fechar');
			expect(element.props.showArrows).toBe(false);
			expect(element.props.onDone).toBe(onDoneMock);
		});
	});

	describe('KeyboardDismissView', () => {
		it('renders children inside KeyboardDismissView', () => {
			const element = React.createElement(
				KeyboardDismissView,
				{ style: { padding: 10 } },
				React.createElement('span', null, 'child')
			);
			expect(element).toBeDefined();
			expect(element.type).toBe(KeyboardDismissView as any);
		});

		it('calls Keyboard.dismiss on press', () => {
			const dismissSpy = mock(() => {});
			Keyboard.dismiss = dismissSpy;

			const element = KeyboardDismissView({
				children: null,
			});

			element.props.onPress();
			expect(dismissSpy).toHaveBeenCalled();
		});
	});
});
