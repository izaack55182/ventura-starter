import { href, Link, useFetcher, useSubmit } from 'react-router'
import { SITE_CONFIG } from '@/config/site'
import { useUser } from '@/features/user/utils'
import { type ColorScheme, useColorScheme } from '@/routes/resource/color-scheme'
import { cn, getUserImgSrc } from '@/utils/misc'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuPortal,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { Icon, type IconName } from './ui/icon'

const THEMES: { value: ColorScheme; label: string; icon: IconName }[] = [
	{ value: 'light', label: 'Claro', icon: 'sun' },
	{ value: 'dark', label: 'Oscuro', icon: 'moon' },
	{ value: 'system', label: 'Sistema', icon: 'laptop' },
]

const itemClassName = 'cursor-pointer gap-3 py-2.5 text-foreground/80 focus:text-foreground'

interface UserDropdownProps {
	className?: string
	align?: 'start' | 'end'
}

export function UserDropdown({ className, align = 'end' }: UserDropdownProps) {
	const user = useUser()
	const submit = useSubmit()
	const themeFetcher = useFetcher()
	const colorScheme = useColorScheme()
	const themeIcon = THEMES.find((theme) => theme.value === colorScheme)?.icon ?? 'sun'

	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger
				aria-label="Menú de usuario"
				className={cn(
					'flex h-11 min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl bg-secondary px-2 text-secondary-foreground outline-hidden transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent',
					className
				)}
			>
				<img
					className="size-7 shrink-0 rounded-full object-cover"
					alt=""
					src={getUserImgSrc(user.image?.objectKey)}
					width={28}
					height={28}
				/>
				<span className="truncate text-sm font-semibold">{user.firstName ?? user.username}</span>
				<Icon
					name="ellipsis-vertical"
					className="ml-auto size-4 text-muted-foreground"
					aria-hidden
				/>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align={align}
				sideOffset={8}
				className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
			>
				<DropdownMenuItem asChild className={itemClassName}>
					<Link to="/" prefetch="intent">
						<Icon name="globe" aria-hidden />
						Inicio
					</Link>
				</DropdownMenuItem>
				<DropdownMenuItem asChild className={itemClassName}>
					<a href={SITE_CONFIG.sameAs[0]} target="_blank" rel="noreferrer">
						<Icon name="github-logo" aria-hidden />
						GitHub
						<Icon name="arrow-up-right" className="ml-auto opacity-60" aria-hidden />
					</a>
				</DropdownMenuItem>
				<DropdownMenuSub>
					<DropdownMenuSubTrigger className={itemClassName}>
						<Icon name={themeIcon} aria-hidden />
						Tema
					</DropdownMenuSubTrigger>
					<DropdownMenuPortal>
						<DropdownMenuSubContent sideOffset={8} className="min-w-40">
							<DropdownMenuRadioGroup
								value={colorScheme}
								onValueChange={(value) =>
									themeFetcher.submit(
										{ colorScheme: value },
										{ method: 'POST', action: href('/r/color-scheme') }
									)
								}
							>
								{THEMES.map((theme) => (
									<DropdownMenuRadioItem
										key={theme.value}
										value={theme.value}
										className={itemClassName}
										// Mantiene el menú abierto para poder comparar temas
										onSelect={(event) => event.preventDefault()}
									>
										<Icon name={theme.icon} className="size-4" aria-hidden />
										{theme.label}
									</DropdownMenuRadioItem>
								))}
							</DropdownMenuRadioGroup>
						</DropdownMenuSubContent>
					</DropdownMenuPortal>
				</DropdownMenuSub>
				<DropdownMenuItem asChild className={itemClassName}>
					<Link to="/c/profile" prefetch="intent">
						<Icon name="settings" aria-hidden />
						Configuración
					</Link>
				</DropdownMenuItem>
				<DropdownMenuItem
					className={cn(
						itemClassName,
						'text-destructive focus:bg-destructive/10 focus:text-destructive dark:text-red-400 dark:focus:text-red-400'
					)}
					onSelect={() => submit(null, { method: 'POST', action: '/logout' })}
				>
					<Icon name="log-out" aria-hidden />
					Cerrar sesión
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
