import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sun, Moon, Settings, User } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";

interface ThreePanelLayoutProps {
  leftPanel: React.ReactNode;
  centerPanel: React.ReactNode;
  rightPanel: React.ReactNode;
}

export default function ThreePanelLayout({ leftPanel, centerPanel, rightPanel }: ThreePanelLayoutProps) {
  const { theme, setTheme } = useTheme();
  const [leftWidth, setLeftWidth] = useState(25);
  const [rightWidth, setRightWidth] = useState(25);

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <header className="gradient-bg text-primary-foreground p-4 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
              <span className="text-lg font-bold">M</span>
            </div>
            <h1 className="text-xl font-bold" data-testid="app-title">Marimo Smart Notebook</h1>
            <span className="text-sm opacity-80">AI-Powered Python Development</span>
          </div>
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              className="bg-white/20 hover:bg-white/30 text-primary-foreground"
              data-testid="button-toggle-theme"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="bg-white/20 hover:bg-white/30 text-primary-foreground"
              data-testid="button-settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-white/30 rounded-full flex items-center justify-center">
                <User className="h-4 w-4" />
              </div>
              <span className="text-sm font-medium" data-testid="text-username">Developer</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel */}
        <div 
          className="bg-card border-r border-border flex flex-col min-w-[300px]" 
          style={{ width: `${leftWidth}%` }}
        >
          {leftPanel}
        </div>

        {/* Left Resizer */}
        <div className="resizer" />

        {/* Center Panel */}
        <div className="flex-1 bg-background flex flex-col">
          {centerPanel}
        </div>

        {/* Right Resizer */}
        <div className="resizer" />

        {/* Right Panel */}
        <div 
          className="bg-card border-l border-border flex flex-col min-w-[350px]" 
          style={{ width: `${rightWidth}%` }}
        >
          {rightPanel}
        </div>
      </div>
    </div>
  );
}
