import { type ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

export interface KeyboardDismissViewProps {
	children?: ReactNode;
	style?: StyleProp<ViewStyle>;
	accessible?: boolean;
}

/**
 * Reusable layout wrapper that dismisses the active on-screen keyboard
 * whenever the user taps anywhere outside focused inputs.
 */
export function KeyboardDismissView({
	children,
	style,
	accessible = false,
}: KeyboardDismissViewProps) {
	return (
		<Pressable
			onPress={Keyboard.dismiss}
			style={[styles.container, style]}
			accessible={accessible}
			accessibilityRole='none'
		>
			{children}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		width: '100%',
	},
});
