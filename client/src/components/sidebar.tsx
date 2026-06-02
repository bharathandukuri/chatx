import { Settings } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip"
import { Button } from "./ui/button"
import { useNavigate } from "react-router-dom"

function Sidebar() {
  const navigate = useNavigate()

  return (
    <aside className="flex h-screen w-14 flex-col items-center bg-primary py-4">
      <div></div>

      <div className="grow"></div>

      <div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              className="text-primary-foreground"
              onClick={() => navigate("/settings/profile")}
            >
              <Settings size={18} />
            </Button>
          </TooltipTrigger>

          <TooltipContent side="right">
            <p>Settings</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </aside>
  )
}

export default Sidebar
