import React from 'react';

interface DynamicFormFieldsProps {
  modelConfig: any;
  formData: any;
  setFormData: (data: any) => void;
  errors: Record<string, string>;
}

export const DynamicFormFields: React.FC<DynamicFormFieldsProps> = ({
  modelConfig,
  formData,
  setFormData,
  errors
}) => {
  const renderField = (field: any) => {
    const commonProps = {
      className: `w-full px-4 py-3 bg-[#0d1117] border rounded-xl focus:outline-none focus:border-blue-500 transition-colors ${
        errors[field.name] ? 'border-red-500' : 'border-[#2d3748]'
      }`
    };

    switch (field.type) {
      case 'select':
        return (
          <select
            value={formData[field.name] || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, [field.name]: e.target.value }))}
            {...commonProps}
          >
            <option value="">Select {field.label}</option>
            {field.options?.map((option: any) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        );

      case 'number':
        return (
          <input
            type="number"
            min="0"
            step="1"
            value={formData[field.name] || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, [field.name]: e.target.value }))}
            placeholder={field.placeholder || '0'}
            {...commonProps}
          />
        );

      default:
        return (
          <input
            type="text"
            value={formData[field.name] || ''}
            onChange={(e) => setFormData(prev => ({ ...prev, [field.name]: e.target.value }))}
            placeholder={field.placeholder || ''}
            {...commonProps}
          />
        );
    }
  };

  return (
    <div className="space-y-4">
      {modelConfig.fields.map((field: any, index: number) => (
        <div key={field.name}>
          <label className="block text-sm font-medium mb-2 text-gray-300">
            {field.label} {field.required && '*'}
          </label>
          {renderField(field)}
          {errors[field.name] && (
            <p className="text-red-400 text-sm mt-1">{errors[field.name]}</p>
          )}
        </div>
      ))}
    </div>
  );
};
