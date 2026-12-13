import {useImperativeHandle, useRef, useState, forwardRef, useEffect} from 'react';
import styles from './ProcessingLockModalProgressContent.module.scss';
import { STILL_WORKING_DELAY_MS } from '../../../hooks/useStillWorking';
import { StillWorkingLine } from '../stillWorkingHint';

export type Step = {
    key?: string;
    title: string;
    weight?: number;
};

export type ProcessingProgressHandle = {
    init: (steps: Step[], opts?: {title?: string; subStepsForKey?: Record<string, Step[]>}) => void;
    updateProgress: (update: {mainStepIndex?: number; stepIndex?: number; stepKey?: string; subStepKey?: string; percent?: number; title?: string; note?: string; subStepCompleted?: boolean}) => void;
    addSubSteps: (stepKey: string, subSteps: Step[]) => void;
    increment: (stepIndexOrKey: number | string, deltaPercent: number) => void;
    complete: (success: boolean, message?: string, autoHideMs?: number | null) => void;
    close: () => void;
};

const ProcessingLockModalProgressContent = forwardRef<
    ProcessingProgressHandle,
    {
        onClose?: ()=>void;
        /** Shown when the current step runs past `slowHintThresholdMs` with no activity. */
        slowHintText?: string;
        /** How long a step may run with no progress update before the slow hint shows. */
        slowHintThresholdMs?: number;
    }
>(({onClose, slowHintText, slowHintThresholdMs = STILL_WORKING_DELAY_MS}, ref) => {
    // main steps (e.g., verifying, submitting)
    const mainStepsRef = useRef<Step[]>([]);
    const [currentMainIndex, setCurrentMainIndex] = useState<number>(0);
    const uploadingIndexRef = useRef<number>(-1);

    // substeps used for the uploading phase (rendered once, updated imperatively)
    const [subStepsList, setSubStepsList] = useState<Step[]>([]);
    const subStepsContainerRef = useRef<HTMLDivElement | null>(null);
    const subStepRefs = useRef<Array<{barRef: HTMLDivElement | null; noteRef: HTMLDivElement | null; titleRef: HTMLDivElement | null;}>>([]);

    const titleRef = useRef<HTMLDivElement | null>(null);
    const overallBarFillRef = useRef<HTMLDivElement | null>(null);
    const finalTimeoutRef = useRef<any>(null);

    // "Taking longer than usual" safety net. The generic net that makes a
    // hang visible on its own: ANY step (including the
    // app's own submitFunc) that runs past the threshold with no further
    // progress update reveals the shared `StillWorkingLine`. Every progress
    // update re-arms the timer, so a normally-advancing submit never shows it.
    const [slowShown, setSlowShown] = useState(false);
    const slowTimerRef = useRef<any>(null);
    // Guards a `setSlowShown` firing after the component has unmounted (the
    // timer outliving the modal).
    const mountedRef = useRef(true);
    const disarmSlow = () => {
        if (slowTimerRef.current) { clearTimeout(slowTimerRef.current); slowTimerRef.current = null; }
        if (mountedRef.current) setSlowShown(false);
    };
    const armSlow = () => {
        if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
        if (mountedRef.current) setSlowShown(false);
        slowTimerRef.current = setTimeout(() => {
            if (mountedRef.current) setSlowShown(true);
        }, slowHintThresholdMs);
    };

    useEffect(()=>{
        mountedRef.current = true;
        return ()=>{
            mountedRef.current = false;
            if (finalTimeoutRef.current) clearTimeout(finalTimeoutRef.current);
            if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
        }
    }, []);

    useImperativeHandle(ref, () => ({
        init(steps: Step[], opts) {
            mainStepsRef.current = steps || [];
            // compute uploading index if a step with key 'uploading' exists
            uploadingIndexRef.current = mainStepsRef.current.findIndex(s => s.key === 'uploading');
            setCurrentMainIndex(0);
            if (opts?.title && titleRef.current) titleRef.current.innerText = opts.title;
            if (opts?.subStepsForKey) {
                // if substeps provided for a specific key (e.g., 'uploading'), set them now
                const uploadingKey = Object.keys(opts.subStepsForKey)[0];
                if (uploadingKey) {
                    const subs = opts.subStepsForKey[uploadingKey] || [];
                    setSubStepsList(subs);
                    subStepRefs.current = subs.map(()=>({barRef: null, noteRef: null, titleRef: null}));
                }
            }
            // set initial title if available
            if (mainStepsRef.current && mainStepsRef.current.length > 0 && titleRef.current) {
                titleRef.current.innerText = mainStepsRef.current[0].title;
            }
            armSlow(); // start watching for a stalled first step
        },
        addSubSteps(_stepKey, subSteps) {
            // replace substeps list (render once)
            setSubStepsList(subSteps || []);
            subStepRefs.current = subSteps.map(()=>({barRef: null, noteRef: null, titleRef: null}));
        },
        updateProgress({mainStepIndex, stepIndex, stepKey, subStepKey, percent, title, note, subStepCompleted}) {
            armSlow(); // any progress activity re-arms the slow-step watchdog
            // main step change
            if (typeof mainStepIndex === 'number') {
                setCurrentMainIndex(mainStepIndex);
                if (mainStepsRef.current && mainStepsRef.current[mainStepIndex] && titleRef.current) {
                    titleRef.current.innerText = mainStepsRef.current[mainStepIndex].title;
                }
            }

            // overall bar update
            if (typeof stepIndex === 'number' && stepIndex === -1 && typeof percent === 'number') {
                if (overallBarFillRef.current) {
                    const clamped = Math.max(0, Math.min(1, percent));
                    overallBarFillRef.current.style.width = `${Math.round(clamped * 100)}%`;
                }
                return;
            }

            // sub-step updates (by index or by key)
            let idx = -1;
            if (typeof stepIndex === 'number' && stepIndex >= 0) idx = stepIndex;
            else if (subStepKey && subStepsList) idx = subStepsList.findIndex(s => s.key === subStepKey);
            else if (stepKey && subStepsList) idx = subStepsList.findIndex(s => s.key === stepKey);

            if (idx >= 0) {
                const refs = subStepRefs.current[idx];
                if (!refs) return;
                if (refs.barRef && typeof percent === 'number') {
                    const clamped = Math.max(0, Math.min(1, percent));
                    refs.barRef.style.width = `${Math.round(clamped * 100)}%`;
                    refs.barRef.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
                }
                if (refs.titleRef && title) refs.titleRef.innerText = title;
                if (refs.noteRef) refs.noteRef.innerText = note || '';
                if (subStepCompleted && refs.titleRef) refs.titleRef.classList.add(styles.stepCompleted);
                try { refs.titleRef?.scrollIntoView({behavior: 'smooth', block: 'center'} as any); } catch (e) {}
            }
        },
        increment(stepIndexOrKey, deltaPercent) {
            let idx = typeof stepIndexOrKey === 'number' ? stepIndexOrKey : subStepsList.findIndex(s=>s.key === stepIndexOrKey);
            if (idx == null || idx < 0) return;
            const refs = subStepRefs.current[idx];
            if (!refs || !refs.barRef) return;
            const currentWidth = parseFloat(refs.barRef.style.width.replace('%','') || '0');
            const newPct = Math.max(0, Math.min(100, currentWidth + deltaPercent * 100));
            refs.barRef.style.width = `${Math.round(newPct)}%`;
            refs.barRef.setAttribute('aria-valuenow', String(Math.round(newPct)));
        },
        complete(success, message, autoHideMs = 1000) {
            disarmSlow(); // terminal — stop the slow-step watchdog
            if (titleRef.current) titleRef.current.innerText = message || (success ? 'Completed' : 'Failed');
            if (autoHideMs != null && success) {
                finalTimeoutRef.current = setTimeout(()=>{
                    if (onClose) onClose();
                }, autoHideMs);
            }
        },
        close() {
            disarmSlow();
            if (onClose) onClose();
        }
    }), [onClose, subStepsList]);

    const showSubSteps = subStepsList.length > 0 && currentMainIndex === uploadingIndexRef.current;

    return (
        <div className={styles.container}>
            <div className={styles.title} ref={(el)=> { titleRef.current = el; }}>Processing...</div>

            {slowShown && (
                <StillWorkingLine translationMap={slowHintText ? { stillWorking: slowHintText } : undefined} />
            )}

            <div className={styles.progressBarArea}>
                <div className={styles.overallLabel}>Overall progress</div>
                <div className={styles.overallBarTrack}>
                    <div className={styles.overallBarFill} ref={(el)=> { overallBarFillRef.current = el; }} style={{width: '0%'}} aria-hidden />
                </div>
            </div>

            {showSubSteps && (
                <div className={styles.subSteps} ref={(el)=> { subStepsContainerRef.current = el; }}>
                    {subStepsList.map((s, i)=> (
                        <div className={styles.stepRow} key={s.key || `${i}`}>
                            <div className={styles.stepTitle} ref={(el)=> { if (subStepRefs.current[i]) { subStepRefs.current[i].titleRef = el; } }}>{s.title}</div>
                            <div className={styles.stepBarTrack}>
                                <div
                                    className={styles.stepBarFill}
                                    ref={(el)=> { if (subStepRefs.current[i]) { subStepRefs.current[i].barRef = el as HTMLDivElement | null; } }}
                                    style={{width: '0%'}}
                                    role="progressbar"
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={0}
                                />
                            </div>
                            <div className={styles.stepNote} ref={(el)=> { if (subStepRefs.current[i]) { subStepRefs.current[i].noteRef = el; } }} />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
});

export default ProcessingLockModalProgressContent;
