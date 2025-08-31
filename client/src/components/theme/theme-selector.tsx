import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Palette } from "lucide-react";

const themes = [
  { name: 'Pink Gradient', value: 'pink', colors: ['from-pink-500', 'to-rose-500'] },
  { name: 'Green Nature', value: 'green', colors: ['from-green-500', 'to-emerald-500'] },
  { name: 'Red Fire', value: 'red', colors: ['from-red-500', 'to-orange-500'] },
  { name: 'Blue Ocean', value: 'blue', colors: ['from-blue-500', 'to-cyan-500'] },
  { name: 'Orange Sunset', value: 'orange', colors: ['from-orange-500', 'to-yellow-500'] },
  { name: 'Purple Galaxy', value: 'purple', colors: ['from-purple-500', 'to-violet-500'] },
  { name: 'Black & White', value: 'mono', colors: ['from-gray-800', 'to-gray-600'] }
];

export default function ThemeSelector() {
  const [currentTheme, setCurrentTheme] = useState('pink');
  const [open, setOpen] = useState(false);

  const applyTheme = (theme: string) => {
    const root = document.documentElement;
    
    // Reset all theme classes
    themes.forEach(t => {
      root.classList.remove(`theme-${t.value}`);
    });
    
    // Apply new theme class
    root.classList.add(`theme-${theme}`);
    
    // Update CSS variables based on theme
    switch (theme) {
      case 'green':
        root.style.setProperty('--gradient-from', '#10b981');
        root.style.setProperty('--gradient-to', '#059669');
        root.style.setProperty('--primary', '142 69% 58%');
        break;
      case 'red':
        root.style.setProperty('--gradient-from', '#ef4444');
        root.style.setProperty('--gradient-to', '#f97316');
        root.style.setProperty('--primary', '0 84% 60%');
        break;
      case 'blue':
        root.style.setProperty('--gradient-from', '#3b82f6');
        root.style.setProperty('--gradient-to', '#06b6d4');
        root.style.setProperty('--primary', '221 83% 53%');
        break;
      case 'orange':
        root.style.setProperty('--gradient-from', '#f97316');
        root.style.setProperty('--gradient-to', '#eab308');
        root.style.setProperty('--primary', '25 95% 53%');
        break;
      case 'purple':
        root.style.setProperty('--gradient-from', '#8b5cf6');
        root.style.setProperty('--gradient-to', '#7c3aed');
        root.style.setProperty('--primary', '262 83% 58%');
        break;
      case 'mono':
        root.style.setProperty('--gradient-from', '#1f2937');
        root.style.setProperty('--gradient-to', '#4b5563');
        root.style.setProperty('--primary', '220 9% 46%');
        break;
      default: // pink
        root.style.setProperty('--gradient-from', '#ec4899');
        root.style.setProperty('--gradient-to', '#f43f5e');
        root.style.setProperty('--primary', '346 77% 49%');
        break;
    }
    
    setCurrentTheme(theme);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="fixed top-4 right-4 z-50"
          data-testid="button-theme-selector"
        >
          <Palette className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Choose Theme</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {themes.map((theme) => (
            <Button
              key={theme.value}
              variant={currentTheme === theme.value ? "default" : "outline"}
              className="h-16 flex-col space-y-2 relative overflow-hidden"
              onClick={() => applyTheme(theme.value)}
              data-testid={`button-theme-${theme.value}`}
            >
              <div className={`absolute inset-0 bg-gradient-to-r ${theme.colors[0]} ${theme.colors[1]} opacity-20`} />
              <span className="relative z-10 font-medium">{theme.name}</span>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}