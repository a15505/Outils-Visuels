
import React, { useState } from 'react';
import { CardData } from '../types';
import { CARD_DIMENSIONS } from '../constants';

interface ConnectionLayerProps {
  cards: CardData[];
  width: number;
  height: number;
  isEditable?: boolean;
  onRemoveConnection?: (sourceId: string, targetId: string) => void;
  onToggleLockConnection?: (sourceId: string, targetId: string, startSide: string, endSide: string) => void;
  tempConnection?: {
      start: { x: number, y: number };
      end: { x: number, y: number };
  } | null;
}

const ConnectionLayer: React.FC<ConnectionLayerProps> = ({ cards, width, height, isEditable = true, onRemoveConnection, onToggleLockConnection, tempConnection }) => {
  const getRect = (card: CardData) => {
      const baseDims = CARD_DIMENSIONS[card.size];
      const actualWidth = card.customWidth || baseDims.width;
      let actualHeight = 0;

      if (card.customHeight) {
          actualHeight = card.customHeight;
      } else {
          const ratioMultiplier = card.aspectRatio === '16:9' ? 9/16 : card.aspectRatio === '4:3' ? 3/4 : 1;
          const imageHeight = actualWidth * ratioMultiplier;
          const padding = card.titlePadding ?? 5;
          const fontSize = card.titleFontSize || 14;
          const titleAreaHeight = card.hasTitle ? (fontSize * 1.2 + padding * 2) : 0; 
          actualHeight = titleAreaHeight + imageHeight;
      }

      return {
          x: card.position.x,
          y: card.position.y,
          w: actualWidth,
          h: actualHeight,
          cx: card.position.x + actualWidth / 2,
          cy: card.position.y + actualHeight / 2
      };
  };

  const renderPaths = () => {
    const paths: React.ReactElement[] = [];

    cards.forEach(sourceCard => {
      sourceCard.connections.forEach(targetId => {
        const targetCard = cards.find(c => c.id === targetId);
        if (targetCard) {
          const s = getRect(sourceCard);
          const t = getRect(targetCard);

          let path = "";
          let midPoint = { x: 0, y: 0 };

          let isSameRow = false;
          let currentStartSide = '';
          let currentEndSide = '';

          const lockedInfo = sourceCard.lockedConnections?.[targetId];

          if (lockedInfo) {
              isSameRow = (lockedInfo.startSide === 'right' || lockedInfo.startSide === 'left');
              currentStartSide = lockedInfo.startSide;
              currentEndSide = lockedInfo.endSide;
          } else {
              const deltaX = t.cx - s.cx;
              const deltaY = t.cy - s.cy;
              isSameRow = Math.abs(deltaY) < (s.h/2 + t.h/2 - 10); 
              if (isSameRow) {
                  currentStartSide = deltaX > 0 ? 'right' : 'left';
                  currentEndSide = deltaX > 0 ? 'left' : 'right';
              } else {
                  currentStartSide = deltaY > 0 ? 'bottom' : 'top';
                  currentEndSide = deltaY > 0 ? 'top' : 'bottom';
              }
          }

          if (isSameRow) {
              const startX = currentStartSide === 'right' ? s.x + s.w : s.x;
              const endX = currentEndSide === 'left' ? t.x : t.x + t.w;
              const midX = (startX + endX) / 2;
              path = `M ${startX} ${s.cy} L ${midX} ${s.cy} L ${midX} ${t.cy} L ${endX} ${t.cy}`;
              midPoint = { x: midX, y: (s.cy + t.cy) / 2 };
          } else {
              const startY = currentStartSide === 'bottom' ? s.y + s.h : s.y;
              const endY = currentEndSide === 'top' ? t.y : t.y + t.h;
              const midY = (startY + endY) / 2;
              path = `M ${s.cx} ${startY} L ${s.cx} ${midY} L ${t.cx} ${midY} L ${t.cx} ${endY}`;
              midPoint = { x: (s.cx + t.cx) / 2, y: midY };
          }

          const connId = `${sourceCard.id}-${targetId}`;

          paths.push(
            <g 
                key={connId}
                style={{ pointerEvents: 'all' }}
            >
              {/* LARGE invisible thick path for easier selection/hover */}
              <path 
                d={path} 
                stroke="rgba(0,0,0,0)" 
                strokeWidth="40" 
                fill="none" 
                style={{ cursor: isEditable ? 'pointer' : 'default' }}
              />
              {/* Visible Path */}
              <path 
                d={path} 
                stroke="#212529" 
                strokeWidth="3" 
                fill="none" 
                strokeLinejoin="round" 
                strokeLinecap="round" 
                style={{ pointerEvents: 'none' }}
              />
              
              {/* Delete and Lock Buttons - Always visible in edit mode */}
              {isEditable && (
                  <g style={{ 
                      pointerEvents: 'auto'
                  }}>
                      {/* Delete Button */}
                      <circle 
                        cx={midPoint.x - 14} 
                        cy={midPoint.y} 
                        r="12" 
                        fill="#dc3545" 
                        stroke="#fff"
                        strokeWidth="2"
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                            e.stopPropagation();
                            onRemoveConnection?.(sourceCard.id, targetId);
                        }}
                      />
                      <text 
                        x={midPoint.x - 14} 
                        y={midPoint.y + 4} 
                        textAnchor="middle" 
                        fill="white" 
                        fontSize="14" 
                        fontWeight="bold" 
                        style={{ pointerEvents: 'none' }}
                      >
                        ×
                      </text>

                      {/* Lock Button */}
                      <circle 
                        cx={midPoint.x + 14} 
                        cy={midPoint.y} 
                        r="12" 
                        fill={lockedInfo ? "#198754" : "#6c757d"} 
                        stroke="#fff"
                        strokeWidth="2"
                        style={{ cursor: 'pointer' }}
                        onClick={(e) => {
                            e.stopPropagation();
                            onToggleLockConnection?.(sourceCard.id, targetId, currentStartSide, currentEndSide);
                        }}
                      />
                      <text 
                        x={midPoint.x + 14} 
                        y={midPoint.y + 4} 
                        textAnchor="middle" 
                        fill="white" 
                        fontSize="12" 
                        style={{ pointerEvents: 'none' }}
                      >
                        {lockedInfo ? "🔒" : "🔓"}
                      </text>
                  </g>
              )}
            </g>
          );
        }
      });
    });

    return paths;
  };

  return (
    <svg 
      width={width} 
      height={height} 
      style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none', zIndex: 0 }}
    >
      <g style={{ pointerEvents: 'none' }}>
        {renderPaths()}
      </g>
      {tempConnection && (
           <line 
           x1={tempConnection.start.x} 
           y1={tempConnection.start.y} 
           x2={tempConnection.end.x} 
           y2={tempConnection.end.y} 
           stroke="#0d6efd" 
           strokeWidth="2" 
           strokeDasharray="5,5"
           style={{ pointerEvents: 'none' }}
         />
      )}
    </svg>
  );
};

export default ConnectionLayer;
