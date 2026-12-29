import { findAppHotkeyConflicts } from '@tanstack/react-hotkeys'
import { expect, it } from 'vitest'
import { appHotkeys } from '@/config/hotkeys'

it('ningún atajo choca con otro en ninguna plataforma', () => {
	expect(findAppHotkeyConflicts(appHotkeys)).toEqual([])
})
