/**
 * The registered tools. The editor looks a tool up by id here and forwards
 * input — adding a P3–P5 tool is a new module in this list, nothing more. Order
 * is toolbar order.
 */

import type { GlyphTool } from './toolRegistry';
import type { GlyphToolId } from '../types';
import { selectTool } from './selectTool';
import { nodeTool } from './nodeTool';
import { pencilTool } from './pencilTool';
import { penTool } from './penTool';
import { lineTool } from './lineTool';
import { rectTool, ellipseTool, polygonTool } from './shapeTools';
import { eraserTool } from './eraserTool';

export const TOOLS: GlyphTool[] = [
    selectTool,
    nodeTool,
    pencilTool,
    penTool,
    lineTool,
    rectTool,
    ellipseTool,
    polygonTool,
    eraserTool,
];

export const TOOL_BY_ID: Record<GlyphToolId, GlyphTool> = {
    select: selectTool,
    node: nodeTool,
    pencil: pencilTool,
    pen: penTool,
    line: lineTool,
    rect: rectTool,
    ellipse: ellipseTool,
    polygon: polygonTool,
    eraser: eraserTool,
};

/** Map single-key shortcut → tool id (lower-case), for the editor's keyboard. */
export const TOOL_SHORTCUTS: Record<string, GlyphToolId> = Object.fromEntries(
    TOOLS.map((t) => [t.shortcut, t.id]),
) as Record<string, GlyphToolId>;

export type { GlyphTool, ToolContext, ToolPointerEvent } from './toolRegistry';
