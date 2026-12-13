/**
 * @fileoverview Reusable pannable/zoomable canvas component.
 *
 * This component provides a container with pan and zoom functionality
 * using react-zoom-pan-pinch. It can be used for any content that needs
 * to be navigable via touch gestures or mouse interactions.
 *
 * @module pannableCanvas/PannableCanvas
 */

import { forwardRef, useImperativeHandle, useRef, useCallback, useState, useEffect, useLayoutEffect } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import type { ReactZoomPanPinchRef, ReactZoomPanPinchContentRef } from 'react-zoom-pan-pinch';
import classNames from 'classnames';
import { SequentialSegmentLoader } from '../../../graphics/loading/spinner/angledBoxLoadingBar/angledBoxLoadingBar';
import type { PannableCanvasProps, PannableCanvasRef, Transform, AutoFitAxis } from './types';
import PannableCanvasControls from './pannableCanvasControls';
import styles from './pannableCanvas.module.scss';

/**
 * Calculate optimal scale to fit content within viewport.
 *
 * @param contentWidth - Width of the content to fit
 * @param contentHeight - Height of the content to fit
 * @param viewportWidth - Available viewport width
 * @param viewportHeight - Available viewport height
 * @param axis - Which axis to fit: 'width', 'height', or 'both'
 * @param padding - Padding to apply around content
 * @param minScale - Minimum allowed scale
 * @param maxScale - Maximum allowed scale
 * @returns Calculated scale clamped between min and max
 */
export function calculateFitScale(
    contentWidth: number,
    contentHeight: number,
    viewportWidth: number,
    viewportHeight: number,
    axis: AutoFitAxis = 'both',
    padding: number = 0,
    minScale: number = 0.1,
    maxScale: number = 3
): number {
    // Account for padding on both sides
    const availableWidth = viewportWidth - padding * 2;
    const availableHeight = viewportHeight - padding * 2;

    // Prevent division by zero
    if (contentWidth <= 0 || contentHeight <= 0) return 1;
    if (availableWidth <= 0 || availableHeight <= 0) return minScale;

    let scale: number;

    switch (axis) {
        case 'width':
            scale = availableWidth / contentWidth;
            break;
        case 'height':
            scale = availableHeight / contentHeight;
            break;
        case 'both':
        default:
            // Use the more restrictive scale to ensure entire content fits
            scale = Math.min(
                availableWidth / contentWidth,
                availableHeight / contentHeight
            );
            break;
    }

    // Clamp to min/max bounds
    return Math.max(minScale, Math.min(maxScale, scale));
}

/**
 * PannableCanvas - A reusable component that provides pan and zoom
 * functionality for any content.
 *
 * Features:
 * - Mouse wheel zoom
 * - Touch pinch-to-zoom
 * - Click and drag panning
 * - Touch panning
 * - Configurable zoom controls
 * - Double-click to reset
 * - Imperative API via ref
 * - Auto-fit content to viewport
 *
 * @example
 * const canvasRef = useRef<PannableCanvasRef>(null);
 *
 * <PannableCanvas
 *   ref={canvasRef}
 *   contentDimensions={{ width: 1200, height: 800 }}
 *   showControls
 *   centerOnInit
 * >
 *   <MyDiagram />
 * </PannableCanvas>
 *
 * // With auto-fit:
 * <PannableCanvas
 *   contentDimensions={{ autoFit: { enabled: true, axis: 'both', padding: 20 } }}
 * >
 *   <MyContent />
 * </PannableCanvas>
 *
 * // Later: canvasRef.current?.resetView()
 */
const PannableCanvas = forwardRef<PannableCanvasRef, PannableCanvasProps>(
    function PannableCanvas(
        {
            contentDimensions,
            children,
            initialScale = 1,
            minScale = 0.1,
            maxScale = 3,
            showControls = true,
            centerOnInit = true,
            enableWheel = true,
            enablePinch = true,
            enablePan = true,
            doubleClickMode = 'reset',
            enableVelocity = false,
            onTransformChange,
            className,
            style,
            controlsPosition = 'bottom-right',
            ariaLabel,
        },
        ref
    ) {
        const transformRef = useRef<ReactZoomPanPinchRef>(null);
        const containerRef = useRef<HTMLDivElement>(null);

        // Auto-fit configuration
        const autoFit = contentDimensions?.autoFit;
        const isAutoFitEnabled = autoFit?.enabled ?? false;

        // State for auto-fit measurement phase
        const [isMeasuring, setIsMeasuring] = useState(isAutoFitEnabled);
        const [calculatedScale, setCalculatedScale] = useState<number | null>(null);

        // Sync isMeasuring state when autoFit changes
        useEffect(() => {
            if (isAutoFitEnabled) {
                setIsMeasuring(true);
                setCalculatedScale(null);
            } else {
                setIsMeasuring(false);
            }
        }, [isAutoFitEnabled]);

        /**
         * Calculate position based on initialPosition alignment.
         * Returns { x, y } coordinates for the transform.
         */
        const calculateAlignedPosition = useCallback((
            viewportWidth: number,
            viewportHeight: number,
            scaledContentWidth: number,
            scaledContentHeight: number,
            initialPos: PannableCanvasProps['contentDimensions']
        ): { x: number; y: number } => {
            const position = initialPos?.initialPosition;

            // Default to center if no position specified
            if (!position) {
                return {
                    x: (viewportWidth - scaledContentWidth) / 2,
                    y: (viewportHeight - scaledContentHeight) / 2,
                };
            }

            // Handle coordinate [x, y] - center viewport on this point
            if (Array.isArray(position)) {
                const [cx, cy] = position;
                const scale = scaledContentWidth > 0 ? scaledContentWidth / (scaledContentWidth) : 1;
                return {
                    x: (viewportWidth / 2) - (cx * scale),
                    y: (viewportHeight / 2) - (cy * scale),
                };
            }

            // Handle string alignment positions
            switch (position) {
                case 'center':
                    return {
                        x: (viewportWidth - scaledContentWidth) / 2,
                        y: (viewportHeight - scaledContentHeight) / 2,
                    };
                case 'top':
                    return {
                        x: (viewportWidth - scaledContentWidth) / 2,
                        y: 0,
                    };
                case 'top-left':
                    return {
                        x: 0,
                        y: 0,
                    };
                case 'top-right':
                    return {
                        x: viewportWidth - scaledContentWidth,
                        y: 0,
                    };
                case 'bottom':
                    return {
                        x: (viewportWidth - scaledContentWidth) / 2,
                        y: viewportHeight - scaledContentHeight,
                    };
                case 'bottom-left':
                    return {
                        x: 0,
                        y: viewportHeight - scaledContentHeight,
                    };
                case 'bottom-right':
                    return {
                        x: viewportWidth - scaledContentWidth,
                        y: viewportHeight - scaledContentHeight,
                    };
                case 'left':
                    return {
                        x: 0,
                        y: (viewportHeight - scaledContentHeight) / 2,
                    };
                case 'right':
                    return {
                        x: viewportWidth - scaledContentWidth,
                        y: (viewportHeight - scaledContentHeight) / 2,
                    };
                default:
                    return {
                        x: (viewportWidth - scaledContentWidth) / 2,
                        y: (viewportHeight - scaledContentHeight) / 2,
                    };
            }
        }, []);

        /**
         * Calculate and apply fit scale based on current content and viewport dimensions.
         * Takes initialPosition into account for final positioning.
         */
        const applyFitToContent = useCallback((
            axis: AutoFitAxis = 'both',
            padding: number = 0
        ) => {
            const ref = transformRef.current;
            if (!ref) return;

            const { wrapperComponent, contentComponent } = ref.instance;
            if (!wrapperComponent || !contentComponent) return;

            const viewportWidth = wrapperComponent.offsetWidth;
            const viewportHeight = wrapperComponent.offsetHeight;
            const contentWidth = contentComponent.scrollWidth;
            const contentHeight = contentComponent.scrollHeight;

            const scale = calculateFitScale(
                contentWidth,
                contentHeight,
                viewportWidth,
                viewportHeight,
                axis,
                padding,
                minScale,
                maxScale
            );

            // Calculate positioned based on initialPosition alignment
            const scaledWidth = contentWidth * scale;
            const scaledHeight = contentHeight * scale;
            const { x, y } = calculateAlignedPosition(
                viewportWidth,
                viewportHeight,
                scaledWidth,
                scaledHeight,
                contentDimensions
            );

            ref.setTransform(x, y, scale);
        }, [minScale, maxScale, contentDimensions, calculateAlignedPosition]);

        // Handle initial positioning manually if specified
        const handleInit = useCallback((ref: ReactZoomPanPinchRef) => {
            // If auto-fit is enabled, we handle positioning separately
            if (isAutoFitEnabled) return;

            const initialPos = contentDimensions?.initialPosition;
            if (!initialPos) return;

            const { wrapperComponent, contentComponent } = ref.instance;
            if (!wrapperComponent || !contentComponent) return;

            const wrapperWidth = wrapperComponent.offsetWidth;
            const wrapperHeight = wrapperComponent.offsetHeight;
            const contentWidth = contentComponent.offsetWidth;
            const contentHeight = contentComponent.offsetHeight;
            const scale = initialScale;

            let targetX = 0;
            let targetY = 0;

            if (Array.isArray(initialPos)) {
                // Coordinate [x, y] - center viewport on this point
                const [cx, cy] = initialPos;
                targetX = (wrapperWidth / 2) - (cx * scale);
                targetY = (wrapperHeight / 2) - (cy * scale);
            } else {
                // String alignment
                switch (initialPos) {
                    case 'center':
                        targetX = (wrapperWidth - contentWidth * scale) / 2;
                        targetY = (wrapperHeight - contentHeight * scale) / 2;
                        break;
                    case 'top':
                        targetX = (wrapperWidth - contentWidth * scale) / 2;
                        targetY = 0;
                        break;
                    case 'top-left':
                        targetX = 0;
                        targetY = 0;
                        break;
                    case 'top-right':
                        targetX = wrapperWidth - contentWidth * scale;
                        targetY = 0;
                        break;
                    case 'bottom':
                        targetX = (wrapperWidth - contentWidth * scale) / 2;
                        targetY = wrapperHeight - contentHeight * scale;
                        break;
                    case 'bottom-left':
                        targetX = 0;
                        targetY = wrapperHeight - contentHeight * scale;
                        break;
                    case 'bottom-right':
                        targetX = wrapperWidth - contentWidth * scale; // fixed calculation
                        targetY = wrapperHeight - contentHeight * scale;
                        break;
                    case 'left':
                        targetX = 0;
                        targetY = (wrapperHeight - contentHeight * scale) / 2;
                        break;
                    case 'right':
                        targetX = wrapperWidth - contentWidth * scale;
                        targetY = (wrapperHeight - contentHeight * scale) / 2;
                        break;
                }
            }

            ref.setTransform(targetX, targetY, scale);
        }, [contentDimensions?.initialPosition, initialScale]);

        // Track transform changes
        const handleTransformChange = useCallback(
            (ref: ReactZoomPanPinchRef) => {
                if (onTransformChange) {
                    const { positionX, positionY, scale } = ref.state;
                    onTransformChange({ positionX, positionY, scale });
                }
            },
            [onTransformChange]
        );

        // Imperative methods
        useImperativeHandle(
            ref,
            () => ({
                resetView: () => {
                    transformRef.current?.resetTransform();
                },
                fitToView: () => {
                    transformRef.current?.centerView();
                },
                fitToContent: (axis?: AutoFitAxis, padding?: number) => {
                    applyFitToContent(axis ?? 'both', padding ?? 0);
                },
                /**
                 * Re-measure content and apply auto-fit.
                 * Call this when content changes dynamically.
                 */
                remeasure: () => {
                    if (isAutoFitEnabled) {
                        setIsMeasuring(true);
                        setCalculatedScale(null);
                    }
                },
                zoomIn: () => {
                    transformRef.current?.zoomIn();
                },
                zoomOut: () => {
                    transformRef.current?.zoomOut();
                },
                setZoom: (scale: number) => {
                    transformRef.current?.setTransform(
                        transformRef.current.state.positionX,
                        transformRef.current.state.positionY,
                        scale
                    );
                },
                panTo: (x: number, y: number) => {
                    transformRef.current?.setTransform(
                        x,
                        y,
                        transformRef.current.state.scale
                    );
                },
                getTransform: (): Transform => {
                    const state = transformRef.current?.state;
                    return {
                        positionX: state?.positionX ?? 0,
                        positionY: state?.positionY ?? 0,
                        scale: state?.scale ?? 1,
                    };
                },
            }),
            [applyFitToContent, isAutoFitEnabled]
        );

        // Configure double-click behavior
        const doubleClickConfig = {
            disabled: doubleClickMode === 'disabled',
            mode: doubleClickMode === 'disabled' ? 'reset' : doubleClickMode,
        } as const;

        /**
         * Auto-fit measurement effect.
         * When auto-fit is enabled, we wait for content to render,
         * measure it, calculate optimal scale, and reveal.
         */
        useLayoutEffect(() => {
            if (!isAutoFitEnabled) return;

            // Use requestAnimationFrame to ensure content is rendered
            const raf = requestAnimationFrame(() => {
                const ref = transformRef.current;
                if (!ref) {
                    // TransformWrapper not ready yet, try again
                    setIsMeasuring(true);
                    return;
                }

                const { wrapperComponent, contentComponent } = ref.instance;
                if (!wrapperComponent || !contentComponent) {
                    setIsMeasuring(true);
                    return;
                }

                const viewportWidth = wrapperComponent.offsetWidth;
                const viewportHeight = wrapperComponent.offsetHeight;
                const contentWidth = contentComponent.scrollWidth;
                const contentHeight = contentComponent.scrollHeight;

                // Calculate optimal scale
                const scale = calculateFitScale(
                    contentWidth,
                    contentHeight,
                    viewportWidth,
                    viewportHeight,
                    autoFit?.axis ?? 'both',
                    autoFit?.padding ?? 0,
                    minScale,
                    maxScale
                );

                // Calculate position based on initialPosition alignment
                const scaledWidth = contentWidth * scale;
                const scaledHeight = contentHeight * scale;
                const { x, y } = calculateAlignedPosition(
                    viewportWidth,
                    viewportHeight,
                    scaledWidth,
                    scaledHeight,
                    contentDimensions
                );

                ref.setTransform(x, y, scale);
                setCalculatedScale(scale);
                setIsMeasuring(false);
            });

            return () => cancelAnimationFrame(raf);
        }, [isAutoFitEnabled, autoFit?.axis, autoFit?.padding, minScale, maxScale, contentDimensions, calculateAlignedPosition]);

        /**
         * Resize observer for auto-refit when viewport changes.
         */
        useEffect(() => {
            if (!isAutoFitEnabled || !autoFit?.refitOnResize) return;

            const container = containerRef.current;
            if (!container) return;

            let resizeTimeout: number;

            const resizeObserver = new ResizeObserver(() => {
                // Debounce resize handling
                clearTimeout(resizeTimeout);
                resizeTimeout = window.setTimeout(() => {
                    applyFitToContent(autoFit.axis ?? 'both', autoFit.padding ?? 0);
                }, 100);
            });

            resizeObserver.observe(container);

            return () => {
                clearTimeout(resizeTimeout);
                resizeObserver.disconnect();
            };
        }, [isAutoFitEnabled, autoFit?.refitOnResize, autoFit?.axis, autoFit?.padding, applyFitToContent]);

        // Determine effective initial scale (use calculated for auto-fit, otherwise prop)
        const effectiveInitialScale = isAutoFitEnabled && calculatedScale !== null
            ? calculatedScale
            : initialScale;

        return (
            <div
                ref={containerRef}
                className={classNames(
                    styles.canvasContainer,
                    { [styles['canvasContainer--measuring']]: isMeasuring },
                    className
                )}
                style={style}
                role="application"
                aria-label={ariaLabel}
            >
                {/* Loading overlay shown during measurement */}
                {isAutoFitEnabled && (
                    <div
                        className={classNames(
                            styles.loadingOverlay,
                            { [styles['loadingOverlay--hidden']]: !isMeasuring }
                        )}
                        aria-hidden={!isMeasuring}
                    >
                        <SequentialSegmentLoader barAmount={8} interval={80} />
                    </div>
                )}

                <TransformWrapper
                    ref={transformRef}
                    initialScale={effectiveInitialScale}
                    minScale={minScale}
                    maxScale={maxScale}
                    centerOnInit={centerOnInit && !contentDimensions?.initialPosition && !isAutoFitEnabled}
                    doubleClick={doubleClickConfig}
                    wheel={{ disabled: !enableWheel, step: 0.1 }}
                    panning={{
                        disabled: !enablePan,
                        velocityDisabled: !enableVelocity,
                    }}
                    pinch={{ disabled: !enablePinch }}
                    onTransformed={handleTransformChange}
                    onInit={handleInit}
                >
                    {({ zoomIn, zoomOut, resetTransform, centerView }: ReactZoomPanPinchContentRef) => (
                        <>
                            <TransformComponent
                                wrapperStyle={{ width: '100%', height: '100%' }}
                                contentStyle={{
                                    width: contentDimensions?.width ?? 'fit-content',
                                    height: contentDimensions?.height ?? 'fit-content',
                                }}
                            >
                                {children}
                            </TransformComponent>

                            {showControls && (
                                <PannableCanvasControls
                                    onZoomIn={() => zoomIn()}
                                    onZoomOut={() => zoomOut()}
                                    onReset={() => resetTransform()}
                                    onFitToView={
                                        isAutoFitEnabled
                                            ? () => applyFitToContent(autoFit?.axis ?? 'both', autoFit?.padding ?? 0)
                                            : () => centerView()
                                    }
                                    position={controlsPosition}
                                />
                            )}
                        </>
                    )}
                </TransformWrapper>
            </div>
        );
    }
);

export default PannableCanvas;
