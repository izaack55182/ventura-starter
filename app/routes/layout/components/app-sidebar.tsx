import { useFormatForAria, useFormatForDisplay, useHotkey } from '@tanstack/react-hotkeys'
import { useCallback, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarTrigger,
	useSidebar,
} from '@/components/ui/sidebar'
import { UserDropdown } from '@/components/user-dropdown'
import { appHotkeys } from '@/config/hotkeys'
import { isActivePath, NAV_SECTIONS } from '../nav-sections'
import { AppSearch } from './app-search'
import { AppShortcuts } from './app-shortcuts'
import Logo from './logo'

const iconButtonClassName =
	'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'

export default function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
	const { pathname } = useLocation()
	const navigate = useNavigate()
	const formatForDisplay = useFormatForDisplay()
	const formatForAria = useFormatForAria()
	const { setOpenMobile } = useSidebar()
	const [searchOpen, setSearchOpen] = useState(false)

	useHotkey(appHotkeys['nav.dashboard'], () => navigate('/c/dashboard'))
	useHotkey(appHotkeys['nav.orders'], () => navigate('/c/orders'))
	useHotkey(appHotkeys['nav.profile'], () => navigate('/c/profile'))

	// En móvil el menú tapa la página: se cierra al elegir un destino o al buscar
	const closeMobile = () => setOpenMobile(false)
	const handleSearchOpen = useCallback(
		(open: boolean) => {
			if (open) setOpenMobile(false)
			setSearchOpen(open)
		},
		[setOpenMobile]
	)

	return (
		<>
			<Sidebar variant="inset" collapsible="icon" {...props}>
				<SidebarHeader className="flex-row items-center justify-between py-2 pr-1 pl-3 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-3 group-data-[collapsible=icon]:px-0">
					<div className="group-data-[collapsible=icon]:hidden">
						<Logo variant="brand" className="w-32" />
					</div>
					<div className="hidden group-data-[collapsible=icon]:block">
						<Logo variant="icon" />
					</div>
					<div className="flex items-center gap-0.5 group-data-[collapsible=icon]:flex-col">
						<SidebarTrigger className={iconButtonClassName} />
						<Button
							variant="ghost"
							size="icon-sm"
							className={iconButtonClassName}
							title={`Buscar (${formatForDisplay(appHotkeys['app.search'].defaultHotkey)})`}
							aria-keyshortcuts={formatForAria(appHotkeys['app.search'].defaultHotkey)}
							aria-label="Buscar"
							onClick={() => handleSearchOpen(true)}
						>
							<Icon name="search" />
						</Button>
					</div>
				</SidebarHeader>

				<SidebarContent className="gap-5 px-2 pt-3 pb-4 md:px-0">
					{NAV_SECTIONS.map((section) => (
						<SidebarGroup key={section.title} className="p-0">
							<SidebarGroupLabel className="px-3 font-mono font-medium text-muted-foreground">
								{section.title}
							</SidebarGroupLabel>
							<SidebarGroupContent>
								<SidebarMenu className="gap-0.5">
									{section.items.map((item) => (
										<SidebarMenuItem key={item.href}>
											<SidebarMenuButton
												asChild
												tooltip={item.label}
												isActive={isActivePath(pathname, item.href)}
												className="h-9 gap-2.5 rounded-lg px-3 font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent/50 focus-visible:ring-2 data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground [&_svg]:text-muted-foreground data-[active=true]:[&_svg]:text-current"
											>
												<NavLink to={item.href} prefetch="intent" onClick={closeMobile}>
													<Icon name={item.icon} aria-hidden />
													<span>{item.label}</span>
												</NavLink>
											</SidebarMenuButton>

											{item.items && (
												<SidebarMenuSub>
													{item.items.map((sub) => (
														<SidebarMenuSubItem key={sub.href}>
															<SidebarMenuSubButton
																asChild
																isActive={isActivePath(pathname, sub.href)}
															>
																<NavLink to={sub.href} onClick={closeMobile}>
																	<span>{sub.label}</span>
																</NavLink>
															</SidebarMenuSubButton>
														</SidebarMenuSubItem>
													))}
												</SidebarMenuSub>
											)}
										</SidebarMenuItem>
									))}
								</SidebarMenu>
							</SidebarGroupContent>
						</SidebarGroup>
					))}
				</SidebarContent>

				<SidebarFooter className="px-2 pt-2 pb-2 md:px-0 md:pb-0">
					<UserDropdown
						align="start"
						className="w-full rounded-lg bg-transparent text-sidebar-foreground hover:bg-sidebar-accent/50 data-[state=open]:bg-sidebar-accent group-data-[collapsible=icon]:px-1.5 group-data-[collapsible=icon]:[&>span]:hidden group-data-[collapsible=icon]:[&>svg]:hidden"
					/>
				</SidebarFooter>
			</Sidebar>
			<AppSearch open={searchOpen} onOpenChange={handleSearchOpen} />
			<AppShortcuts />
		</>
	)
}
