# 圆形节点+支链高亮+解锁时间（已完成）

哥三条改动：①动作外框改圆形 ②悬停高亮自己那条支链 ③悬停显示距解锁还有多久。

T1 圆形节点 ✅ rect→circle(r26主线/r18侧枝)，中文缩写≤4字(完整名在tooltip)，
已解锁圆内对勾角标
T2 支链高亮 ✅ _highlightBranch：向上遍历祖先链+向下遍历子树，链内opacity1、
其余节点0.2连线0.08，当前节点描边加粗；pointerover/out绑定
T3 解锁时间tooltip ✅ _unlockEta只用evidence的TIMELINE(群体估计)，
已解锁显示成绩，无TIMELINE显示"达标3组×8后解锁"不编时间；大数转年；tooltip跟随鼠标

自我纠错：初版缩写取英文前4字("adva")→改为优先取中文；
俄挺64-160周→转成"约1.2-3年"更友好。

验证：test_tree_circle_hover.js(30断言)、真实SVG渲染(114 circle/0 rect)、
全量绿、CSS 1019/1019；未部署。
