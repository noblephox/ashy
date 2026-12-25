import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar"

export function AvatarExample() {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="flex items-center gap-3">
        <Avatar size="sm">
          <AvatarFallback>AO</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>EV</AvatarFallback>
          <AvatarBadge className="bg-chart-ok" role="img" aria-label="Online" />
        </Avatar>
        <Avatar size="lg">
          <AvatarFallback>MK</AvatarFallback>
        </Avatar>
      </div>

      <AvatarGroup>
        <Avatar>
          <AvatarFallback>AO</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>EV</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>MK</AvatarFallback>
        </Avatar>
        <AvatarGroupCount>+4</AvatarGroupCount>
      </AvatarGroup>
    </div>
  )
}
