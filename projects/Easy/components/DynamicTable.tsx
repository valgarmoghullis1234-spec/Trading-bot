import React from 'react';
import { getModelConfig } from '../lib/prioritizationModels';

interface DynamicTableProps {
  items: any[];
  project: any;
  onOpenItemModal: (item: any) => void;
  onEditItem: (item: any) => void;
  onDeleteItem: (item: any) => void;
  dragOverIndex: number | null;
  draggedItem: any;
  onDragStart: (e: React.DragEvent, item: any) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
}

export const DynamicTable: React.FC<DynamicTableProps> = ({
  items,
  project,
  onOpenItemModal,
  onEditItem,
  onDeleteItem,
  dragOverIndex,
  draggedItem,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd
}) => {
  const modelConfig = getModelConfig(project.prioritization_model);

  const getDisplayScore = (item: any) => {
    // If rice_score exists and is valid, use it (for RICE items)
    if (item.rice_score && item.rice_score !== null && item.rice_score !== undefined) {
      return parseFloat(item.rice_score).toFixed(1);
    }
    
    // For non-RICE items, calculate score using the model's formula
    if (project.prioritization_model !== 'RICE') {
      console.log('🔍 Calculating score for item:', item);
      console.log('🔍 Model config:', modelConfig);
      
      // Prepare data in the format expected by calculateScore
      const scoreData = {
        priority: item.priority_level,
        businessValue: item.business_value,
        effort: item.implementation_effort,
        risk: item.risk_level,
        value: item.value_score,
        ease: item.ease_score,
        strategic: item.strategic_alignment
      };
      
      console.log('🔍 Score data:', scoreData);
      
      const score = modelConfig.calculateScore(scoreData);
      console.log('🔍 Calculated score:', score);
      
      return score ? score.toFixed(1) : '0.0';
    }
    
    return '0.0';
  };

  const getDisplayValue = (item: any, fieldName: string) => {
    // Handle RICE fields for backward compatibility
    if (fieldName === 'reach' && item.reach !== undefined && item.reach !== null) {
      return item.reach;
    }
    if (fieldName === 'impact' && item.impact !== undefined && item.impact !== null) {
      return item.impact === 1 ? 'Low' : item.impact === 2 ? 'Medium' : item.impact === 3 ? 'High' : item.impact;
    }
    if (fieldName === 'confidence' && item.confidence !== undefined && item.confidence !== null) {
      return `${Math.round(item.confidence * 100)}%`;
    }
    if (fieldName === 'effort' && item.effort !== undefined && item.effort !== null) {
      return item.effort;
    }
    
    // Handle dynamic fields
    if (fieldName === 'priority' && item.priority_level) {
      return item.priority_level;
    }
    if (fieldName === 'businessValue' && item.business_value) {
      return item.business_value;
    }
    if (fieldName === 'effort' && item.implementation_effort) {
      return item.implementation_effort;
    }
    if (fieldName === 'risk' && item.risk_level) {
      return item.risk_level;
    }
    if (fieldName === 'ease' && item.ease_score !== undefined && item.ease_score !== null) {
      return item.ease_score;
    }
    if (fieldName === 'value' && item.value_score !== undefined && item.value_score !== null) {
      return item.value_score;
    }
    // Handle Value vs Effort effort field
    if (fieldName === 'effort' && item.effort_score !== undefined && item.effort_score !== null) {
      return item.effort_score;
    }
    if (fieldName === 'strategic' && item.strategic_alignment) {
      return item.strategic_alignment;
    }
    
    return '-';
  };

  const getFieldColor = (fieldName: string) => {
    const colors: { [key: string]: string } = {
      'reach': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      'impact': 'bg-purple-500/20 text-purple-400 border-purple-500/30',
      'confidence': 'bg-green-500/20 text-green-400 border-green-500/30',
      'effort': 'bg-orange-500/20 text-orange-400 border-orange-500/30',
      'priority': 'bg-red-500/20 text-red-400 border-red-500/30',
      'businessValue': 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
      'risk': 'bg-pink-500/20 text-pink-400 border-pink-500/30',
      'ease': 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
      'value': 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
      'strategic': 'bg-violet-500/20 text-violet-400 border-violet-500/30'
    };
    return colors[fieldName] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  };

  const getTableHeaders = () => {
    const headers = ['Item Name', 'Description', 'Type'];
    
    // Add model-specific headers
    modelConfig.fields.forEach(field => {
      headers.push(field.label);
    });
    
    headers.push('Score', 'Actions');
    return headers;
  };

  const getFormulaDisplay = () => {
    switch (project.prioritization_model) {
      case 'RICE':
        return 'RICE = (Reach × Impact × Confidence) ÷ Effort';
      case 'MoSCoW':
        return 'MoSCoW = (Priority × Business Value × Risk) ÷ Effort';
      case 'ICE':
        return 'ICE = Impact + Confidence + Ease';
      case 'Custom':
        return 'Custom = (Value × Strategic Alignment) ÷ Effort';
      case 'Value vs Effort':
        return 'Value vs Effort = Value ÷ Effort';
      default:
        return 'Score';
    }
  };

  const renderTableCell = (item: any, fieldName: string, index: number) => {
    const value = getDisplayValue(item, fieldName);
    const colorClass = getFieldColor(fieldName);
    
    return (
      <td key={fieldName} className="px-3 py-2 text-center">
        <span className={`px-1.5 py-0.5 ${colorClass} rounded text-xs border`}>
          {value}
        </span>
      </td>
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-[#0d1117] border-b border-[#2d3748]">
          <tr>
            {getTableHeaders().map((header, index) => (
              <th key={index} className="px-3 py-2 text-center text-xs font-medium text-gray-400">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#2d3748]">
          {items.map((item, index) => (
            <tr 
              key={item.id} 
              className={`hover:bg-[#0d1117]/50 transition-colors group cursor-move ${
                dragOverIndex === index ? 'bg-blue-500/10 border-t-2 border-blue-500' : ''
              } ${draggedItem?.id === item.id ? 'opacity-50' : ''}`}
              draggable
              onDragStart={(e) => onDragStart(e, item)}
              onDragOver={(e) => onDragOver(e, index)}
              onDragLeave={onDragLeave}
              onDrop={(e) => onDrop(e, index)}
              onDragEnd={onDragEnd}
            >
              {/* Item Name */}
              <td className="px-3 py-2">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded flex items-center justify-center border border-blue-500/30 cursor-grab active:cursor-grabbing">
                    <svg className="w-2.5 h-2.5 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6V7l-5 5 5 5v-3h3v-4zm14 2l-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H7l5 5 5-5h-3v-3z"/>
                    </svg>
                  </div>
                  <span className="text-xs font-bold text-blue-400">{index + 1}</span>
                  <p className="font-medium text-white group-hover:text-blue-400 transition-colors text-xs truncate max-w-[150px] cursor-pointer hover:underline"
                       onClick={() => onOpenItemModal(item)}>
                    {item.title}
                  </p>
                </div>
              </td>
              
              {/* Description */}
              <td className="px-3 py-2">
                <p className="text-xs text-gray-400 truncate max-w-[100px]">{item.description}</p>
              </td>
              
              {/* Type */}
              <td className="px-3 py-2 text-center">
                <span className={`px-1.5 py-0.5 rounded text-xs font-bold border ${
                  item.item_type === 'story' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
                  item.item_type === 'bug' ? 'bg-red-500/20 text-red-400 border-red-500/30' :
                  item.item_type === 'feature' ? 'bg-green-500/20 text-green-400 border-green-500/30' :
                  item.item_type === 'task' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' :
                  'bg-purple-500/20 text-purple-400 border-purple-500/30'
                }`}>
                  {item.item_type || 'story'}
                </span>
              </td>
              
              {/* Dynamic Model Fields */}
              {modelConfig.fields.map((field) => renderTableCell(item, field.name, index))}
              
              {/* Score */}
              <td className="px-3 py-2 text-center">
                <div className="group relative inline-block">
                  <span 
                    className="px-1.5 py-0.5 bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-blue-400 rounded text-xs border border-blue-500/30 font-bold cursor-help"
                    title={getFormulaDisplay()}
                  >
                    {getDisplayScore(item)}
                  </span>
                  {/* Tooltip that appears on hover */}
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50 shadow-lg">
                    {getFormulaDisplay()}
                  </div>
                </div>
              </td>
              
              {/* Actions */}
              <td className="px-3 py-2">
                <div className="flex items-center justify-center gap-2">
                  <button
                    onClick={() => onEditItem(item)}
                    className="text-blue-400 hover:text-blue-300 transition-colors"
                    title="Edit item"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => onDeleteItem(item)}
                    className="text-red-400 hover:text-red-300 transition-colors"
                    title="Delete item"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 011-1h1a1 1 0 011 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
