import { HotkeysProvider } from '@tanstack/react-hotkeys'
import { type ReactNode, useId } from 'react'

/** Con un diálogo o panel abierto, los atajos de la página que queda detrás no responden. */
export function OverlayHotkeyScope({ children }: { children: ReactNode }) {
	return (
		<HotkeysProvider scope={useId()} exclusive>
			{children}
		</HotkeysProvider>
	)
}
