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
      // Confidence is stored as decimal (0-1), display as percentage
      const confidencePercent = item.confidence * 100;
      return `${Math.round(confidencePercent)}%`;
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
    <div className="relative">
      {/* Background glow effect */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-purple-500/5 to-pink-500/10 blur-3xl rounded-3xl"></div>
      
      {/* Table container */}
      <div className="relative bg-gradient-to-br from-[#1a1f2e] via-[#0d1117] to-[#0a0e1a] border border-[#2d3748] rounded-3xl overflow-hidden shadow-2xl">
        {/* Enhanced table header */}
        <div className="bg-gradient-to-r from-[#1a1f2e] via-[#0d1117] to-[#0a0e1a] border-b border-[#2d3748]/50 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold bg-gradient-to-r from-white via-purple-200 to-pink-200 bg-clip-text text-transparent">
                Priority Items
              </h3>
            </div>
            <div className="flex items-center gap-3">
              <span className="px-3 py-1.5 bg-gradient-to-r from-blue-500/20 to-purple-500/20 text-blue-300 rounded-lg border border-blue-500/30 text-sm font-medium">
                {items.length} items
              </span>
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>

        {/* Modern table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gradient-to-r from-[#0d1117] via-[#1a1f2e] to-[#0d1117] border-b border-[#2d3748]/50">
              <tr>
                {getTableHeaders().map((header, index) => (
                  <th key={index} className="px-6 py-4 text-center text-sm font-bold bg-gradient-to-r from-gray-300 to-gray-400 bg-clip-text text-transparent">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2d3748]/30">
              {items.map((item, index) => (
                <tr 
                  key={item.id} 
                  className={`group cursor-move transition-all duration-300 ${
                    dragOverIndex === index 
                      ? 'bg-gradient-to-r from-blue-500/20 to-purple-500/20 border-t-2 border-blue-500 shadow-lg shadow-blue-500/20' 
                      : 'hover:bg-gradient-to-r hover:from-[#0d1117]/50 hover:to-[#1a1f2e]/50'
                  } ${draggedItem?.id === item.id ? 'opacity-50' : ''}`}
                  draggable
                  onDragStart={(e) => onDragStart(e, item)}
                  onDragOver={(e) => onDragOver(e, index)}
                  onDragLeave={onDragLeave}
                  onDrop={(e) => onDrop(e, index)}
                  onDragEnd={onDragEnd}
                >
                  {/* Item Name */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-500/30 to-purple-500/30 rounded-xl flex items-center justify-center border border-blue-500/40 cursor-grab active:cursor-grabbing shadow-lg group-hover:shadow-xl group-hover:scale-110 transition-all duration-300">
                        <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6V7l-5 5 5 5v-3h3v-4zm14 2l-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H7l5 5 5-5h-3v-3z"/>
                        </svg>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                          #{index + 1}
                        </span>
                        <div className="w-px h-4 bg-[#2d3748]/50"></div>
                      </div>
                      <p className="font-semibold text-white group-hover:text-blue-400 transition-all duration-300 text-sm truncate max-w-[200px] cursor-pointer hover:underline group-hover:translate-x-1"
                           onClick={() => onOpenItemModal(item)}>
                        {item.title}
                      </p>
                    </div>
                  </td>
                  
                  {/* Description */}
                  <td className="px-6 py-4">
                    <p className="text-sm text-gray-300 truncate max-w-[150px] leading-relaxed">{item.description || 'No description'}</p>
                  </td>
                  
                  {/* Type */}
                  <td className="px-6 py-4 text-center">
                    <span className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-300 hover:scale-105 ${
                      item.item_type === 'story' ? 'bg-gradient-to-r from-blue-500/30 to-blue-600/20 text-blue-300 border-blue-500/40 shadow-lg shadow-blue-500/20' :
                      item.item_type === 'bug' ? 'bg-gradient-to-r from-red-500/30 to-red-600/20 text-red-300 border-red-500/40 shadow-lg shadow-red-500/20' :
                      item.item_type === 'feature' ? 'bg-gradient-to-r from-green-500/30 to-green-600/20 text-green-300 border-green-500/40 shadow-lg shadow-green-500/20' :
                      item.item_type === 'task' ? 'bg-gradient-to-r from-yellow-500/30 to-yellow-600/20 text-yellow-300 border-yellow-500/40 shadow-lg shadow-yellow-500/20' :
                      'bg-gradient-to-r from-purple-500/30 to-purple-600/20 text-purple-300 border-purple-500/40 shadow-lg shadow-purple-500/20'
                    }`}>
                      {item.item_type || 'story'}
                    </span>
                  </td>
                  
                  {/* Dynamic Model Fields */}
                  {modelConfig.fields.map((field) => (
                    <td key={field.name} className="px-6 py-4 text-center">
                      <span className={`px-3 py-1.5 ${getFieldColor(field.name)} rounded-xl text-xs font-bold border transition-all duration-300 hover:scale-105 shadow-lg`}>
                        {getDisplayValue(item, field.name)}
                      </span>
                    </td>
                  ))}
                  
                  {/* Score */}
                  <td className="px-6 py-4 text-center">
                    <div className="group relative inline-block">
                      <span 
                        className="px-4 py-2 bg-gradient-to-r from-blue-500/30 via-purple-500/30 to-pink-500/30 text-blue-300 rounded-xl border border-blue-500/40 font-bold text-sm cursor-help transition-all duration-300 hover:scale-105 hover:shadow-xl hover:shadow-blue-500/20"
                        title={getFormulaDisplay()}
                      >
                        {getDisplayScore(item)}
                      </span>
                      {/* Enhanced tooltip */}
                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-3 px-4 py-3 bg-gradient-to-r from-gray-900 to-gray-800 text-white text-sm rounded-2xl opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none whitespace-nowrap z-50 shadow-2xl border border-gray-700">
                        <div className="font-bold mb-1">{getFormulaDisplay()}</div>
                        <div className="text-xs text-gray-300">Click to view details</div>
                        <div className="absolute top-full left-1/2 transform -translate-x-1/2 -mt-1 w-2 h-2 bg-gray-800 rotate-45"></div>
                      </div>
                    </div>
                  </td>
                  
                  {/* Actions */}
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-3">
                      <button
                        onClick={() => onEditItem(item)}
                        className="w-10 h-10 bg-gradient-to-br from-blue-500/20 to-blue-600/20 hover:from-blue-500/30 hover:to-blue-600/30 text-blue-400 rounded-xl flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-lg hover:shadow-blue-500/20 border border-blue-500/30"
                        title="Edit item"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => onDeleteItem(item)}
                        className="w-10 h-10 bg-gradient-to-br from-red-500/20 to-red-600/20 hover:from-red-500/30 hover:to-red-600/30 text-red-400 rounded-xl flex items-center justify-center transition-all duration-300 hover:scale-110 hover:shadow-lg hover:shadow-red-500/20 border border-red-500/30"
                        title="Delete item"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
      </div>
    </div>
  );
};
