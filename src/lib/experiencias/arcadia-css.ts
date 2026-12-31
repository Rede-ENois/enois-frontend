export const ARCADIA_CSS = `
@keyframes exp-pop { 0% { transform: scale(.82); opacity: .4 } 60% { transform: scale(1.06); opacity: 1 } 100% { transform: scale(1) } }
@keyframes exp-shake { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-6px) } 40% { transform: translateX(6px) } 60% { transform: translateX(-4px) } 80% { transform: translateX(4px) } }
@keyframes exp-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-7px) } }
@keyframes exp-pulse { 0%,100% { opacity: 1; transform: scale(1) } 50% { opacity: .55; transform: scale(1.08) } }
@keyframes exp-fall { 0% { transform: translateY(-20px) rotate(0deg); opacity: 0 } 15% { opacity: 1 } 100% { transform: translateY(320px) rotate(180deg); opacity: 0 } }
@keyframes exp-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(139,92,246,.35) } 50% { box-shadow: 0 0 0 10px rgba(139,92,246,0) } }
@keyframes exp-slide { 0% { transform: translateX(16px); opacity: 0 } 100% { transform: translateX(0); opacity: 1 } }
.exp-pop { animation: exp-pop .28s ease-out both }
.exp-shake { animation: exp-shake .35s ease-in-out }
.exp-float { animation: exp-float 2.4s ease-in-out infinite }
.exp-pulse { animation: exp-pulse 1s ease-in-out infinite }
.exp-glow { animation: exp-glow 1.6s ease-out infinite }
.exp-slide { animation: exp-slide .22s ease-out both }
`;
