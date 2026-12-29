import { useAppHotkeyList, useFormatForDisplay, useHotkey } from '@tanstack/react-hotkeys'
import { Fragment, useState } from 'react'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { appHotkeys } from '@/config/hotkeys'

/** Ayuda de atajos: se abre con `?` y se arma sola a partir de `config/hotkeys.ts`. */
export function AppShortcuts() {
	const [open, setOpen] = useState(false)
	useHotkey(appHotkeys['app.help'], () => setOpen(true))

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogContent className="max-w-[min(28rem,calc(100%-1.5rem))] gap-5 rounded-[1.75rem] bg-popover p-6">
				<DialogHeader>
					<DialogTitle className="text-h6">Atajos de teclado</DialogTitle>
					<DialogDescription>
						Los de una sola letra no se activan mientras escribes.
					</DialogDescription>
				</DialogHeader>
				<ShortcutList onClose={() => setOpen(false)} />
			</DialogContent>
		</Dialog>
	)
}

function ShortcutList({ onClose }: { onClose: () => void }) {
	const items = useAppHotkeyList()
	const formatForDisplay = useFormatForDisplay()
	const groups = [...new Set(items.map((item) => item.appHotkey.meta?.group))]
	useHotkey(appHotkeys['app.help'], onClose)

	return groups.map((group) => (
		<section key={group}>
			<h3 className="mb-1 text-xs font-medium text-muted-foreground md:text-xs">{group}</h3>
			<ul className="divide-y divide-border">
				{items
					.filter(({ appHotkey }) => appHotkey.meta?.group === group && appHotkey.hotkey)
					.map(({ appHotkey }) => {
						const { hotkey } = appHotkey
						const parts = hotkey ? [formatForDisplay(hotkey, { parts: true })].flat(2) : []
						const isSequence = Array.isArray(hotkey)
						return (
							<li key={appHotkey.id} className="flex items-center justify-between gap-4 py-2">
								{appHotkey.meta?.name}
								<span className="flex items-center gap-1 text-xs text-muted-foreground">
									{parts.map((key, index) => (
										<Fragment key={key}>
											{isSequence && index > 0 && <span className="px-0.5">luego</span>}
											<Kbd>{key}</Kbd>
										</Fragment>
									))}
								</span>
							</li>
						)
					})}
			</ul>
		</section>
	))
}
