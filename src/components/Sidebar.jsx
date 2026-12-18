import { useContext, useLayoutEffect, useRef } from "react";
import { ModeContext } from "../context/ModeContext";
import { backgrounds } from "./backgrounds/registry";

export default function Sidebar() {

    const { grain, monospace, background, dispatch } = useContext(ModeContext);
    const toggleGrain = () => dispatch({ type: 'TOGGLE_GRAIN' });
    const toggleMode = (theme) => () => dispatch({ type: 'SET_THEME', theme });
    const toggleMonospace = () => dispatch({ type: 'TOGGLE_MONOSPACE' });
    const setBackground = (key) => () => dispatch({ type: 'SET_BACKGROUND', background: key });

    // On short screens (landscape phones) the column scrolls; start at the
    // bottom, where Light and Dark are.
    const columnRef = useRef(null);
    useLayoutEffect(() => {
        const column = columnRef.current;
        if (column) column.scrollTop = column.scrollHeight;
    }, []);

    const CommonButton = ({ children, onClick, spanClassName = null }) => (
        <div onClick={onClick}
            className='flex gap-1 items-center uppercase cursor-pointer [writing-mode:vertical-lr] transform rotate-180'
        >
            <span className={spanClassName + `  mr-[2px] w-3 h-3  border`} />
            {children}
        </div>
    )
    //Redo Color
    return (
        <div ref={columnRef} className='z-10  items-center fixed bottom-5 left-0 flex flex-col gap-4 max-h-[calc(100dvh-40px)] overflow-y-auto scrollbar-hide'>
            <CommonButton onClick={toggleMonospace} spanClassName={`border-black  dark:border-white  ${monospace ? 'bg-black dark:bg-white' : ''}`}>
                Monospaced
            </CommonButton>
            {/* One filled square: the background on screen. */}
            {Object.entries(backgrounds).map(([key, { label }]) => (
                <CommonButton key={key} onClick={setBackground(key)} spanClassName={`border-black  dark:border-white  ${background === key ? 'bg-black dark:bg-white' : ''}`}>
                    {label}
                </CommonButton>
            ))}
            <CommonButton onClick={toggleGrain} spanClassName={`border-black  dark:border-white  ${grain ? 'bg-black dark:bg-white' : ''}`}>
                Grain
            </CommonButton>
            <CommonButton onClick={toggleMode('dark')} spanClassName={`border-black bg-white dark:bg-white`} >
                Dark
            </CommonButton>
            <CommonButton onClick={toggleMode('light')} spanClassName={`border-white bg-black`} >
                Light
            </CommonButton>
        </div >
    )
}
