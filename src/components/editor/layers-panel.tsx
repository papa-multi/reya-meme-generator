"use client";

import { CSS } from "@dnd-kit/utilities";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useMemo, useState } from "react";
import { useEditorStore } from "@/store/editor-store";
import type { MemeLayer } from "@/types/editor";

interface LayerItemProps {
  layer: MemeLayer;
  selected: boolean;
  onSelect: (layerId: string, additive: boolean) => void;
  onRename: (layerId: string, name: string) => void;
  onToggleHidden: (layerId: string, hidden: boolean) => void;
  onToggleLocked: (layerId: string, locked: boolean) => void;
}

function LayerItem({ layer, selected, onSelect, onRename, onToggleHidden, onToggleLocked }: LayerItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: layer.id,
  });
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(layer.name);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-lg px-2 py-2 transition-all duration-200 ${
        selected ? "surface-raised ring-1 ring-[var(--border-hover)]" : "surface-muted"
      }`}
      onClick={(event) => {
        onSelect(layer.id, event.shiftKey);
      }}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="text-secondary-token cursor-grab rounded-md px-1 hover:bg-[rgba(255,255,255,0.14)]"
          {...attributes}
          {...listeners}
          aria-label="Drag layer"
        >
          ::
        </button>

        {editing ? (
          <input
            autoFocus
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            onBlur={() => {
              onRename(layer.id, draftName);
              setEditing(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onRename(layer.id, draftName);
                setEditing(false);
              }
            }}
            className="input-dark min-w-0 flex-1 rounded px-1 py-0.5 text-xs"
          />
        ) : (
          <button
            type="button"
            onDoubleClick={() => {
              setDraftName(layer.name);
              setEditing(true);
            }}
            className="text-primary-token min-w-0 flex-1 truncate text-left text-xs font-semibold"
          >
            {layer.name}
          </button>
        )}

        {layer.groupId ? <span className="text-primary-token rounded bg-[rgba(255,255,255,0.2)] px-1 text-[10px]">G</span> : null}

        <button
          type="button"
          className="rounded px-1 text-xs hover:bg-[rgba(255,255,255,0.14)]"
          title={layer.hidden ? "Show layer" : "Hide layer"}
          onClick={(event) => {
            event.stopPropagation();
            onToggleHidden(layer.id, !layer.hidden);
          }}
        >
          {layer.hidden ? "🙈" : "👁"}
        </button>
        <button
          type="button"
          className="rounded px-1 text-xs hover:bg-[rgba(255,255,255,0.14)]"
          title={layer.locked ? "Unlock layer" : "Lock layer"}
          onClick={(event) => {
            event.stopPropagation();
            onToggleLocked(layer.id, !layer.locked);
          }}
        >
          {layer.locked ? "🔒" : "🔓"}
        </button>
      </div>
    </div>
  );
}

export function LayersPanel() {
  const scene = useEditorStore((state) => state.scene);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const setLayerOrder = useEditorStore((state) => state.setLayerOrder);
  const renameLayer = useEditorStore((state) => state.renameLayer);
  const setLayerHidden = useEditorStore((state) => state.setLayerHidden);
  const setLayerLocked = useEditorStore((state) => state.setLayerLocked);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 3 } }));

  const topFirstLayers = useMemo(() => [...scene.layers].reverse(), [scene.layers]);

  const handleDragEnd = (event: DragEndEvent) => {
    if (!event.over || event.active.id === event.over.id) {
      return;
    }

    const oldIndex = topFirstLayers.findIndex((layer) => layer.id === event.active.id);
    const newIndex = topFirstLayers.findIndex((layer) => layer.id === event.over?.id);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    const nextTopFirst = arrayMove(topFirstLayers, oldIndex, newIndex);
    const nextBottomFirstIds = nextTopFirst.map((layer) => layer.id).reverse();
    setLayerOrder(nextBottomFirstIds);
  };

  return (
    <div className="space-y-2">
      <div className="text-muted-token text-xs font-semibold uppercase tracking-[0.18em]">Layers</div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={topFirstLayers.map((layer) => layer.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {topFirstLayers.map((layer) => (
              <LayerItem
                key={layer.id}
                layer={layer}
                selected={selectedIds.includes(layer.id)}
                onSelect={selectLayer}
                onRename={renameLayer}
                onToggleHidden={setLayerHidden}
                onToggleLocked={setLayerLocked}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
