import { Icon } from '../ui/icon'

export function ErrorList({ errors, id }: { errors?: string[] | null; id?: string }) {
	if (!errors?.length) return null
	return (
		<div
			id={id}
			className="flex flex-col gap-1.5 mt-2 animate-in fade-in slide-in-from-top-1 duration-300 motion-reduce:animate-none"
		>
			{errors.map((error, i) => (
				<div
					key={i}
					className="flex items-center gap-2 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive"
				>
					<Icon name="circle-alert" className="size-4 shrink-0 opacity-80" />
					<span className="text-[13px] font-medium tracking-tight">{error}</span>
				</div>
			))}
		</div>
	)
}
