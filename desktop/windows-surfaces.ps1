# Read-only geometry of ordinary visible top-level windows; no titles, screenshots or input.
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class NinhoWindows {
    public class WindowRect {
        public string id;
        public int x, y, width, height;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct RECT { public int Left, Top, Right, Bottom; }
    private delegate bool EnumProc(IntPtr hwnd, IntPtr param);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc cb, IntPtr param);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowTextLength(IntPtr hwnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetClassName(IntPtr hwnd, StringBuilder name, int count);
    [DllImport("user32.dll", EntryPoint="GetWindowLongW")] private static extern int GetWindowLong(IntPtr hwnd, int index);
    [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
    [DllImport("user32.dll")] private static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
    [DllImport("dwmapi.dll", EntryPoint="DwmGetWindowAttribute")] private static extern int DwmRect(IntPtr hwnd, int attr, out RECT rect, int size);
    [DllImport("dwmapi.dll", EntryPoint="DwmGetWindowAttribute")] private static extern int DwmInt(IntPtr hwnd, int attr, out int value, int size);
    public static WindowRect[] List(uint ownPid) {
        // Per-monitor DPI-aware context for GetWindowRect fallback.
        IntPtr oldDpi=IntPtr.Zero;
        try { oldDpi=SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
        var result=new List<WindowRect>();
        try {
            EnumWindows(delegate(IntPtr hwnd,IntPtr p) {
                if(result.Count>=128) return false;
                uint pid; GetWindowThreadProcessId(hwnd,out pid);
                if(pid==ownPid||!IsWindowVisible(hwnd)||IsIconic(hwnd)||GetWindowTextLength(hwnd)==0) return true;
                if((GetWindowLong(hwnd,-20)&0x80)!=0) return true; // tool window
                var cls=new StringBuilder(128); GetClassName(hwnd,cls,cls.Capacity);
                string name=cls.ToString();
                if(name=="Shell_TrayWnd"||name=="Shell_SecondaryTrayWnd"||name=="Progman"||name=="WorkerW"||name=="Windows.UI.Core.CoreWindow") return true;
                int cloaked;
                if(DwmInt(hwnd,14,out cloaked,4)==0 && cloaked!=0) return true;
                RECT rect;
                if(DwmRect(hwnd,9,out rect,Marshal.SizeOf(typeof(RECT)))!=0 && !GetWindowRect(hwnd,out rect)) return true;
                int w=rect.Right-rect.Left,h=rect.Bottom-rect.Top;
                if(w<100||h<65) return true;
                result.Add(new WindowRect {id=hwnd.ToInt64().ToString(),x=rect.Left,y=rect.Top,width=w,height=h});
                return true;
            },IntPtr.Zero);
        } finally {
            if(oldDpi!=IntPtr.Zero) try { SetThreadDpiAwarenessContext(oldDpi); } catch {}
        }
        return result.ToArray();
    }
}
'@
while ($true) {
    $rects = @([NinhoWindows]::List([uint32]$env:NINHO_OWN_PID))
    # JSON Lines; never includes a window title or screenshot.
    [Console]::WriteLine((ConvertTo-Json -InputObject $rects -Compress -Depth 3))
    Start-Sleep -Milliseconds 420
}
