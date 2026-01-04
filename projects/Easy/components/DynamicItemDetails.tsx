import React from 'react';
import { getModelConfig } from '../lib/prioritizationModels';

interface DynamicItemDetailsProps {
  item: any;
  project: any;
}

export const DynamicItemDetails: React.FC<DynamicItemDetailsProps> = ({ item, project }) => {
  const modelConfig = getModelConfig(project.prioritization_model);

  const getDisplayScore = (item: any) => {
    // If rice_score exists and is valid, use it (for RICE items)
    if (item.rice_score && item.rice_score !== null && item.rice_score !== undefined) {
      return parseFloat(item.rice_score).toFixed(1);
    }
    
    // For non-RICE items, calculate score using the model's formula
    if (project.prioritization_model !== 'RICE') {
      console.log('🔍 Item Details - Calculating score for item:', item);
      console.log('🔍 Item Details - Model config:', modelConfig);
      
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
      
      console.log('🔍 Item Details - Score data:', scoreData);
      
      const score = modelConfig.calculateScore(scoreData);
      console.log('🔍 Item Details - Calculated score:', score);
      
      return score ? score.toFixed(1) : '0.0';
    }
    
    return '0.0';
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

  const getDisplayValue = (fieldName: string) => {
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
      'reach': 'from-blue-500 to-blue-600',
      'impact': 'from-purple-500 to-purple-600',
      'confidence': 'from-green-500 to-green-600',
      'effort': 'from-orange-500 to-orange-600',
      'priority': 'from-red-500 to-red-600',
      'businessValue': 'from-indigo-500 to-indigo-600',
      'risk': 'from-pink-500 to-pink-600',
      'ease': 'from-cyan-500 to-cyan-600',
      'value': 'from-emerald-500 to-emerald-600',
      'strategic': 'from-violet-500 to-violet-600'
    };
    return colors[fieldName] || 'from-gray-500 to-gray-600';
  };

  return (
    <div className="space-y-6">
      {/* Dynamic Model Fields */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {modelConfig.fields.map((field) => (
          <div key={field.name}>
            <label className="block text-sm font-medium mb-2 text-gray-300">
              {field.label}
            </label>
            <div className={`px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-center`}>
              <span className={`px-3 py-1 bg-gradient-to-r ${getFieldColor(field.name)} text-white rounded-lg text-sm font-bold`}>
                {getDisplayValue(field.name)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Score Display */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium mb-2 text-gray-300">Due Date</label>
          <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-white">
            {item.due_date ? new Date(item.due_date).toLocaleDateString() : 'No due date set'}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-gray-300">
            {modelConfig.name} Score
          </label>
          <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl">
            <div className="flex items-center justify-center gap-2">
              <span className={`px-3 py-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg text-sm font-bold`}>
                {getDisplayScore(item)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
