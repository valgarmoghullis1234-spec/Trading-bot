// Dynamic form field configurations for different prioritization models
export const PRIORITIZATION_MODELS = {
  RICE: {
    name: 'RICE',
    description: 'Reach × Impact × Confidence ÷ Effort',
    fields: [
      {
        name: 'reach',
        label: 'Reach',
        type: 'number',
        required: true,
        placeholder: 'Number of users affected',
        validation: (value: string) => {
          const num = parseInt(value);
          if (!value || isNaN(num) || num < 0 || !Number.isInteger(num)) {
            return 'Valid whole number for reach is required';
          }
          return null;
        }
      },
      {
        name: 'impact',
        label: 'Impact',
        type: 'select',
        required: true,
        options: [
          { value: 'low', label: 'Low (1)' },
          { value: 'medium', label: 'Medium (2)' },
          { value: 'high', label: 'High (3)' }
        ],
        validation: (value: string) => {
          if (!value) return 'Impact is required';
          return null;
        }
      },
      {
        name: 'confidence',
        label: 'Confidence',
        type: 'select',
        required: true,
        options: [
          { value: '25', label: '25%' },
          { value: '50', label: '50%' },
          { value: '75', label: '75%' },
          { value: '100', label: '100%' }
        ],
        validation: (value: string) => {
          if (!value) return 'Confidence is required';
          return null;
        }
      },
      {
        name: 'effort',
        label: 'Effort',
        type: 'number',
        required: true,
        placeholder: 'Person-weeks required',
        validation: (value: string) => {
          const num = parseInt(value);
          if (!value || isNaN(num) || num < 0 || !Number.isInteger(num)) {
            return 'Valid whole number for effort is required';
          }
          return null;
        }
      }
    ],
    calculateScore: (data: any) => {
      const impactMap: { [key: string]: number } = { low: 1, medium: 2, high: 3 };
      const reach = parseInt(data.reach);
      const impact = impactMap[data.impact];
      const confidence = parseFloat(data.confidence) / 100;
      const effort = parseInt(data.effort);
      return (reach * impact * confidence) / effort;
    }
  },
  MoSCoW: {
    name: 'MoSCoW',
    description: 'Must have, Should have, Could have, Won\'t have',
    fields: [
      {
        name: 'priority',
        label: 'Priority Level',
        type: 'select',
        required: true,
        options: [
          { value: 'must', label: 'Must Have' },
          { value: 'should', label: 'Should Have' },
          { value: 'could', label: 'Could Have' },
          { value: 'wont', label: 'Won\'t Have' }
        ],
        validation: (value: string) => {
          if (!value) return 'Priority level is required';
          return null;
        }
      },
      {
        name: 'businessValue',
        label: 'Business Value',
        type: 'select',
        required: true,
        options: [
          { value: 'critical', label: 'Critical' },
          { value: 'high', label: 'High' },
          { value: 'medium', label: 'Medium' },
          { value: 'low', label: 'Low' }
        ],
        validation: (value: string) => {
          if (!value) return 'Business value is required';
          return null;
        }
      },
      {
        name: 'effort',
        label: 'Implementation Effort',
        type: 'select',
        required: true,
        options: [
          { value: 'low', label: 'Low (1-2 weeks)' },
          { value: 'medium', label: 'Medium (3-6 weeks)' },
          { value: 'high', label: 'High (7+ weeks)' }
        ],
        validation: (value: string) => {
          if (!value) return 'Implementation effort is required';
          return null;
        }
      },
      {
        name: 'risk',
        label: 'Risk Level',
        type: 'select',
        required: true,
        options: [
          { value: 'low', label: 'Low' },
          { value: 'medium', label: 'Medium' },
          { value: 'high', label: 'High' }
        ],
        validation: (value: string) => {
          if (!value) return 'Risk level is required';
          return null;
        }
      }
    ],
    calculateScore: (data: any) => {
      const priorityScores = { must: 4, should: 3, could: 2, wont: 1 };
      const valueScores = { critical: 4, high: 3, medium: 2, low: 1 };
      const effortScores = { low: 3, medium: 2, high: 1 };
      const riskScores = { low: 3, medium: 2, high: 1 };
      
      const priorityScore = priorityScores[data.priority];
      const valueScore = valueScores[data.businessValue];
      const effortScore = effortScores[data.effort];
      const riskScore = riskScores[data.risk];
      
      return (priorityScore * valueScore * riskScore) / effortScore;
    }
  },
  ICE: {
    name: 'ICE',
    description: 'Impact + Confidence + Ease',
    fields: [
      {
        name: 'impact',
        label: 'Impact',
        type: 'select',
        required: true,
        options: [
          { value: '1', label: '1 (Low)' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
          { value: '4', label: '4' },
          { value: '5', label: '5 (High)' }
        ],
        validation: (value: string) => {
          if (!value) return 'Impact is required';
          return null;
        }
      },
      {
        name: 'confidence',
        label: 'Confidence',
        type: 'select',
        required: true,
        options: [
          { value: '1', label: '1 (Low)' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
          { value: '4', label: '4' },
          { value: '5', label: '5 (High)' }
        ],
        validation: (value: string) => {
          if (!value) return 'Confidence is required';
          return null;
        }
      },
      {
        name: 'ease',
        label: 'Ease of Implementation',
        type: 'select',
        required: true,
        options: [
          { value: '1', label: '1 (Difficult)' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
          { value: '4', label: '4' },
          { value: '5', label: '5 (Easy)' }
        ],
        validation: (value: string) => {
          if (!value) return 'Ease is required';
          return null;
        }
      }
    ],
    calculateScore: (data: any) => {
      const impact = parseInt(data.impact);
      const confidence = parseInt(data.confidence);
      const ease = parseInt(data.ease);
      return impact + confidence + ease;
    }
  },
  Custom: {
    name: 'Custom',
    description: 'Define your own scoring criteria',
    fields: [
      {
        name: 'value',
        label: 'Value Score',
        type: 'number',
        required: true,
        placeholder: '1-100',
        validation: (value: string) => {
          const num = parseInt(value);
          if (!value || isNaN(num) || num < 1 || num > 100) {
            return 'Value score must be between 1-100';
          }
          return null;
        }
      },
      {
        name: 'effort',
        label: 'Effort Score',
        type: 'number',
        required: true,
        placeholder: '1-100',
        validation: (value: string) => {
          const num = parseInt(value);
          if (!value || isNaN(num) || num < 1 || num > 100) {
            return 'Effort score must be between 1-100';
          }
          return null;
        }
      },
      {
        name: 'strategic',
        label: 'Strategic Alignment',
        type: 'select',
        required: true,
        options: [
          { value: 'low', label: 'Low' },
          { value: 'medium', label: 'Medium' },
          { value: 'high', label: 'High' }
        ],
        validation: (value: string) => {
          if (!value) return 'Strategic alignment is required';
          return null;
        }
      }
    ],
    calculateScore: (data: any) => {
      const valueScore = parseInt(data.value);
      const effortScore = parseInt(data.effort);
      const strategicScores = { low: 1, medium: 2, high: 3 };
      const strategicScore = strategicScores[data.strategic];
      
      return (valueScore * strategicScore) / effortScore;
    }
  },
  'Value vs Effort': {
    name: 'Value vs Effort',
    description: 'Value vs Effort Matrix',
    fields: [
      {
        name: 'value',
        label: 'Value Score',
        type: 'number',
        required: true,
        placeholder: '1-100',
        validation: (value: string) => {
          const num = parseInt(value);
          if (!value || isNaN(num) || num < 1 || num > 100) {
            return 'Value score must be between 1-100';
          }
          return null;
        }
      },
      {
        name: 'effort',
        label: 'Effort Score',
        type: 'number',
        required: true,
        placeholder: '1-100',
        validation: (value: string) => {
          const num = parseInt(value);
          if (!value || isNaN(num) || num < 1 || num > 100) {
            return 'Effort score must be between 1-100';
          }
          return null;
        }
      }
    ],
    calculateScore: (data: any) => {
      const valueScore = parseInt(data.value);
      const effortScore = parseInt(data.effort);
      
      // Simple ratio: Higher value and lower effort = higher priority
      return effortScore > 0 ? valueScore / effortScore : 0;
    }
  }
};

export const getModelConfig = (modelName: string) => {
  return PRIORITIZATION_MODELS[modelName as keyof typeof PRIORITIZATION_MODELS] || PRIORITIZATION_MODELS.RICE;
};
