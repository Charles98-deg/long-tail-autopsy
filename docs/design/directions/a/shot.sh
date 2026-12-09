D=file:///home/charles/trending-autopsy/docs/design/directions/a
C="google-chrome --headless=new --no-sandbox --hide-scrollbars --force-device-scale-factor=1 --force-prefers-reduced-motion --virtual-time-budget=3000"
cd /home/charles/trending-autopsy/docs/design/directions/a
python3 build.py >/dev/null
$C --window-size=360,800 --screenshot=board.png $D/preview-board.html 2>&1 | tail -1
$C --window-size=360,${PH:-1100} --screenshot=pool.png $D/preview-pool.html 2>&1 | tail -1
$C --window-size=1200,630 --screenshot=og.png $D/preview-og.html 2>&1 | tail -1
