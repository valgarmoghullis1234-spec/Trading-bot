import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Project, createProjectItem, getProjectItems, ProjectItem, updateProject } from '../lib/projects';
import { supabase } from '../lib/supabase_admin';
import { getModelConfig } from '../lib/prioritizationModels';
import { calculateAIScore, applyAIScoresToFormData } from '../lib/aiScoring';
import { DynamicFormFields } from './DynamicFormFields';
import { DynamicTable } from './DynamicTable';
import { DynamicItemDetails } from './DynamicItemDetails';

// Menu Icon component
const MenuIcon = () => (
  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
    <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/>
  </svg>
);

interface ProjectDetailProps {
  project: Project;
  onBack: () => void;
  onProjectUpdate?: () => void;
  onToggleSidebar?: () => void;
}

export const ProjectDetail: React.FC<ProjectDetailProps> = ({ project, onBack, onProjectUpdate, onToggleSidebar }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewItem, setShowNewItem] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<ProjectItem | null>(null);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [showExcelUpload, setShowExcelUpload] = useState(false);
  const [isAddingInline, setIsAddingInline] = useState(false);
  const [isCalculatingAI, setIsCalculatingAI] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState(null);
  
  // Get the prioritization model configuration
  const modelConfig = getModelConfig(project.prioritization_model);
  
  // Initialize form data based on model fields
  const getInitialFormData = () => {
    const initial: any = {
      title: '',
      description: '',
      dueDate: '',
      itemType: 'story'
    };
    
    // Add default values for each model field
    modelConfig.fields.forEach(field => {
      if (field.name === 'confidence') {
        initial[field.name] = '50'; // Default to 50%
      } else {
        initial[field.name] = '';
      }
    });
    
    return initial;
  };
  
  const [formData, setFormData] = useState(getInitialFormData());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [draggedItem, setDraggedItem] = useState<ProjectItem | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [showItemModal, setShowItemModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ProjectItem | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [uploadSuccess, setUploadSuccess] = useState<string>('');
  
  // Sorting state
  const [sortBy, setSortBy] = useState<string>('manual');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  
  // Inline form state for quick add
  const [inlineFormData, setInlineFormData] = useState(getInitialFormData());
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});

  // Load project items
  useEffect(() => {
    const loadItems = async () => {
      if (project?.id) {
        setLoading(true);
        try {
          const projectItems = await getProjectItems(project.id);
          setItems(projectItems);
        } catch (error) {
          console.error('Error loading items:', error);
        } finally {
          setLoading(false);
        }
      }
    };

    loadItems();
  }, [project?.id]);

  // Handle Escape key to close modal
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showNewItem) {
        setShowNewItem(false);
        setFormData(getInitialFormData());
        setErrors({});
        setAiSuggestions(null);
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showNewItem]);

  const calculateAIScores = async () => {
    if (!formData.title.trim() || !formData.description.trim()) {
      setErrors({ title: 'Title and description are required for AI calculation' });
      return;
    }

    setIsCalculatingAI(true);
    setAiSuggestions(null);

    try {
      const aiResponse = await calculateAIScore({
        title: formData.title,
        description: formData.description,
        model: project.prioritization_model,
        projectContext: {
          name: project.name,
          description: project.description,
          app_type: project.app_type,
          business_model: project.business_model,
          technology_stack: project.technology_stack
        }
      });

      setAiSuggestions(aiResponse);
      
      // Auto-fill form with AI suggestions
      const aiFormData = applyAIScoresToFormData(aiResponse, project.prioritization_model);
      setFormData(prev => ({ ...prev, ...aiFormData }));

    } catch (error) {
      console.error('AI calculation error:', error);
      setErrors({ title: 'Failed to calculate AI scores. Please try manual entry.' });
    } finally {
      setIsCalculatingAI(false);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Create item form submitted');
    console.log('Form data:', formData);
    
    if (validateForm()) {
      console.log('Form validation passed');
      try {
        if (!user) throw new Error('User not authenticated');
        
        console.log('User authenticated:', user.id);
        
        // Calculate score based on the model
        const score = modelConfig.calculateScore(formData);
        
        // Prepare item data with dynamic fields
        const itemData: any = {
          title: formData.title,
          description: formData.description,
          project_id: project.id,
          user_id: user.id,
          due_date: formData.dueDate,
          item_type: formData.itemType,
          rice_score: score // Store the calculated score
        };
        
        // Add model-specific fields
        modelConfig.fields.forEach(field => {
          if (field.type === 'number') {
            itemData[field.name] = parseInt(formData[field.name]) || 0;
          } else if (field.name === 'impact' && project.prioritization_model === 'RICE') {
            // Convert impact string to number for RICE model
            const impactMap: { [key: string]: number } = { low: 1, medium: 2, high: 3 };
            itemData[field.name] = impactMap[formData[field.name]] || 1;
          } else if (field.name === 'confidence') {
            // Convert confidence percentage to decimal for storage
            const confidenceValue = parseFloat(formData[field.name]) / 100;
            itemData[field.name] = confidenceValue;
          } else {
            itemData[field.name] = formData[field.name];
          }
        });
        
        console.log('Creating item with data:', itemData);
        
        const newItem = await createProjectItem(itemData, project.prioritization_model);

        console.log('Item created successfully:', newItem);

        setItems(prev => [newItem, ...prev]);
        
        // Update project items count in database
        await updateProject(project.id, {
          items_count: items.length + 1
        });
        
        console.log('Project updated with new item count');
        
        // Notify parent component
        if (onProjectUpdate) {
          onProjectUpdate();
        }
        
        console.log('Closing modal and resetting form');
        setShowNewItem(false);
        setFormData(getInitialFormData());
        setErrors({});
      } catch (error) {
        console.error('Error creating item:', error);
      }
    } else {
      console.log('Form validation failed:', errors);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    // Validate title
    if (!formData.title.trim()) {
      newErrors.title = 'Item title is required';
    }
    
    // Validate dynamic fields based on model
    modelConfig.fields.forEach(field => {
      if (field.required && !formData[field.name]) {
        newErrors[field.name] = `${field.label} is required`;
      } else if (field.validation && formData[field.name]) {
        const error = field.validation(formData[field.name]);
        if (error) {
          newErrors[field.name] = error;
        }
      }
    });
    
    // Validate due date
    if (formData.dueDate) {
      const dueDate = new Date(formData.dueDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Set to start of day for comparison
      if (dueDate <= today) {
        newErrors.dueDate = 'Due date must be in the future';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const getImpactLabel = (impact: number) => {
    switch (impact) {
      case 1: return 'Low';
      case 2: return 'Medium';
      case 3: return 'High';
      default: return impact.toString();
    }
  };

  const getConfidenceLabel = (confidence: number) => {
    // Confidence is stored as decimal (0-1), convert to percentage for display
    const confidencePercent = confidence * 100;
    return `${Math.round(confidencePercent)}%`;
  };

  const calculateRICEScore = (item: ProjectItem) => {
  // Prevent division by zero
  if (!item.effort || item.effort === 0) {
    return {
      score: 0,
      urgencyLevel: 'normal',
      urgencyMultiplier: 1.0
    };
  }
  
  const baseScore = (item.reach * item.impact * item.confidence) / item.effort;
  
  // Add due date urgency multiplier
  let urgencyMultiplier = 1.0;
  let urgencyLevel = 'normal';
  
  if (item.due_date) {
    const dueDate = new Date(item.due_date);
    const today = new Date();
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    // Urgency logic based on days until due
    if (daysUntilDue <= 0) {
      // Overdue - highest priority
      urgencyMultiplier = 2.0;
      urgencyLevel = 'critical';
    } else if (daysUntilDue <= 7) {
      // Due within a week - high priority
      urgencyMultiplier = 1.8;
      urgencyLevel = 'high';
    } else if (daysUntilDue <= 14) {
      // Due within two weeks - medium-high priority
      urgencyMultiplier = 1.5;
      urgencyLevel = 'medium-high';
    } else if (daysUntilDue <= 30) {
      // Due within a month - medium priority
      urgencyMultiplier = 1.3;
      urgencyLevel = 'medium';
    } else if (daysUntilDue <= 60) {
      // Due within two months - low-medium priority
      urgencyMultiplier = 1.1;
      urgencyLevel = 'low-medium';
    } else {
      // Due far in future - normal priority
      urgencyMultiplier = 1.0;
      urgencyLevel = 'normal';
    }
  }
  
  const finalScore = baseScore * urgencyMultiplier;
  return {
    score: finalScore.toFixed(1),
    urgencyLevel,
    hasUrgency: item.due_date !== null
  };
  };

  const getUrgencyColor = (urgencyLevel: string) => {
    switch (urgencyLevel) {
      case 'critical': return 'from-red-500 to-red-600';
      case 'high': return 'from-orange-500 to-orange-600';
      case 'medium-high': return 'from-yellow-500 to-yellow-600';
      case 'medium': return 'from-blue-500 to-blue-600';
      case 'low-medium': return 'from-green-500 to-green-600';
      default: return 'from-blue-500 to-purple-500';
    }
  };

  const openItemModal = (item: ProjectItem) => {
    setSelectedItem(item);
    setShowItemModal(true);
  };

  const closeItemModal = () => {
    setShowItemModal(false);
    setSelectedItem(null);
  };

  const downloadExcel = () => {
    // Prepare data for Excel export
    const exportData = filteredItems.map((item, index) => {
      const riceScore = calculateRICEScore(item);
      return {
        'S.No': index + 1,
        'Title': item.title,
        'Description': item.description || '',
        'Type': item.item_type || 'story',
        'Reach': item.reach,
        'Impact': getImpactLabel(item.impact),
        'Confidence': getConfidenceLabel(item.confidence),
        'Effort': item.effort,
        'RICE Score': riceScore.score,
        'Urgency Level': riceScore.urgencyLevel,
        'Due Date': item.due_date ? new Date(item.due_date).toLocaleDateString() : 'No due date',
        'Created Date': new Date(item.created_at).toLocaleDateString(),
        'Last Updated': new Date(item.updated_at).toLocaleDateString()
      };
    });

    // Convert to CSV format
    const headers = Object.keys(exportData[0] || {});
    const csvContent = [
      headers.join(','),
      ...exportData.map(row => 
        headers.map(header => {
          const value = row[header as keyof typeof row];
          // Escape commas and quotes in values
          const stringValue = String(value).replace(/"/g, '""');
          return `"${stringValue}"`;
        }).join(',')
      )
    ].join('\n');

    // Create and download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${project.name}_items_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadSampleExcel = () => {
    // Create sample data template
    const sampleData = [
      {
        'Title': 'Example: User Login Feature',
        'Description': 'Example: Implement secure user authentication with email and password',
        'Type': 'story', // Valid: story, feature, bug, task
        'Reach': '1000', // Must be a positive number
        'Impact': '3', // Valid: 1 (Low), 2 (Medium), 3 (High)
        'Confidence': '75', // Must be between 0-100 (percentage)
        'Effort': '5', // Must be a positive number
        'Due Date': '2024-12-31' // Optional: YYYY-MM-DD format or leave empty
      },
      {
        'Title': 'Example: Fix Mobile Menu Bug',
        'Description': 'Example: Mobile navigation menu not working on iOS devices',
        'Type': 'bug',
        'Reach': '500',
        'Impact': '2',
        'Confidence': '90',
        'Effort': '2',
        'Due Date': '2024-11-15'
      },
      {
        'Title': 'Example: Dashboard Analytics',
        'Description': 'Example: Add real-time analytics dashboard with charts',
        'Type': 'feature',
        'Reach': '2000',
        'Impact': '3',
        'Confidence': '60',
        'Effort': '8',
        'Due Date': ''
      }
    ];

    // Add instructions row at the top
    const instructions = [
      {
        'Title': 'INSTRUCTIONS - Read this row carefully before filling data below',
        'Description': 'Title: Required | Description: Optional | Type: story/feature/bug/task | Reach: Positive number | Impact: 1(Low)/2(Medium)/3(High) | Confidence: 0-100 | Effort: Positive number | Due Date: YYYY-MM-DD or empty',
        'Type': 'VALIDATION RULES',
        'Reach': 'NUMBER > 0',
        'Impact': '1 OR 2 OR 3',
        'Confidence': '0-100',
        'Effort': 'NUMBER > 0',
        'Due Date': 'YYYY-MM-DD OR EMPTY'
      }
    ];

    const allData = [...instructions, ...sampleData];
    
    // Convert to CSV format
    const headers = Object.keys(allData[0]);
    const csvContent = [
      headers.join(','),
      ...allData.map(row => 
        headers.map(header => {
          const value = row[header as keyof typeof row];
          const stringValue = String(value).replace(/"/g, '""');
          return `"${stringValue}"`;
        }).join(',')
      )
    ].join('\n');

    // Create and download sample file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${project.name}_sample_template.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDeleteItem = async () => {
    if (!itemToDelete || !user) return;

    try {
      // Delete item from database
      const { error } = await supabase
        .from('project_items')
        .delete()
        .eq('id', itemToDelete.id);

      if (error) throw error;

      // Update local state
      setItems(items.filter(item => item.id !== itemToDelete.id));

      // Update project items count
      await updateProject(project.id, {
        items_count: items.length - 1
      });

      // Close modal
      setShowDeleteModal(false);
      setItemToDelete(null);

      // Notify parent component
      if (onProjectUpdate) {
        onProjectUpdate();
      }
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  const openDeleteModal = (item: ProjectItem) => {
    setItemToDelete(item);
    setShowDeleteModal(true);
    setActiveDropdown(null);
  };

  // Inline form handlers
  const handleInlineFormChange = (field: string, value: string) => {
    setInlineFormData(prev => ({ ...prev, [field]: value }));
    // Clear error for this field when user starts typing
    if (inlineErrors[field]) {
      setInlineErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateInlineForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!inlineFormData.title.trim()) {
      newErrors.title = 'Title is required';
    }
    
    // Dynamic validation for model fields
    modelConfig.fields.forEach(field => {
      const value = inlineFormData[field.name];
      
      if (field.required && (!value || (typeof value === 'string' && !value.trim()))) {
        newErrors[field.name] = `${field.label} is required`;
      }
      
      if (field.type === 'number' && value) {
        const numValue = parseFloat(value);
        if (isNaN(numValue) || numValue < 0) {
          newErrors[field.name] = 'Valid positive number required';
        }
        if (field.name === 'confidence' && (numValue < 0 || numValue > 100)) {
          newErrors[field.name] = 'Confidence must be between 0-100';
        }
        // Prevent zero effort for RICE model
        if (field.name === 'effort' && numValue <= 0) {
          newErrors[field.name] = 'Effort must be greater than 0';
        }
      }
    });
    
    setInlineErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInlineSubmit = async () => {
    if (!validateInlineForm()) {
      return;
    }

    try {
      if (!user) throw new Error('User not authenticated');
      
      // Prepare dynamic item data based on form
      const itemData: any = {
        title: inlineFormData.title,
        description: inlineFormData.description,
        project_id: project.id,
        user_id: user.id,
        item_type: inlineFormData.itemType,
        prioritization_model: project.prioritization_model
      };
      
      // Add model-specific fields from the form
      modelConfig.fields.forEach(field => {
        if (field.type === 'number') {
          itemData[field.name] = parseInt(inlineFormData[field.name]) || 0;
        } else if (field.name === 'confidence') {
          // Convert confidence percentage to decimal for storage
          const confidenceValue = parseFloat(inlineFormData[field.name]) / 100;
          itemData[field.name] = confidenceValue;
        } else {
          itemData[field.name] = inlineFormData[field.name];
        }
      });
      
      const newItem = await createProjectItem(itemData);

      setItems(prev => [newItem, ...prev]);
      
      // Update project items count
      await updateProject(project.id, {
        items_count: items.length + 1
      });
      
      // Notify parent component
      if (onProjectUpdate) {
        onProjectUpdate();
      }
      
      // Reset inline form
      setIsAddingInline(false);
      setInlineFormData({
        title: '',
        description: '',
        reach: '',
        impact: '',
        confidence: '',
        effort: '',
        itemType: 'story'
      });
      setInlineErrors({});
    } catch (error) {
      console.error('Error creating item:', error);
    }
  };

  const cancelInlineForm = () => {
    setIsAddingInline(false);
    setInlineFormData({
      title: '',
      description: '',
      reach: '',
      impact: '',
      confidence: '',
      effort: '',
      itemType: 'story'
    });
    setInlineErrors({});
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, item: ProjectItem) => {
    setDraggedItem(item);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    setDragOverIndex(null);
    
    if (!draggedItem) return;
    
    // Get the current filtered items (what's actually displayed in the table)
    const filtered = selectedFilter === 'all' 
      ? items 
      : items.filter(item => item.item_type === selectedFilter);
    
    // Find the dragged item in the filtered items
    const draggedIndex = filtered.findIndex(item => item.id === draggedItem.id);
    
    // Use the visual positions directly - if they're different, reorder
    if (draggedIndex === dropIndex) {
      return;
    }
    
    // Reorder the filtered items using the visual positions
    const newFilteredItems = [...filtered];
    const draggedItemFromList = newFilteredItems[draggedIndex];
    
    // Remove from old position and insert at new position
    newFilteredItems.splice(draggedIndex, 1);
    newFilteredItems.splice(dropIndex, 0, draggedItemFromList);
    
    // Update the main items array to reflect the new order
    // First, remove the dragged item from its original position in the main array
    const newItems = items.filter(item => item.id !== draggedItem.id);
    
    // Then, insert all items back in the new order
    // Items not in filtered list keep their relative order
    const nonFilteredItems = items.filter(item => !filtered.some(fItem => fItem.id === item.id));
    
    // Combine non-filtered items with reordered filtered items
    const finalItems = [...nonFilteredItems, ...newFilteredItems];
    
    setItems(finalItems);
    setDraggedItem(null);
    
    // TODO: Save new order to database
    // This would require adding a position/order column to the database
    console.log('Items reordered:', finalItems.map((item, index) => ({ id: item.id, position: index })));
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverIndex(null);
  };

  // Filter items based on selected filter
  const filteredItems = useMemo(() => {
    let filtered = selectedFilter === 'all' 
      ? items 
      : items.filter(item => item.item_type === selectedFilter);
    
    // Sort items based on selected sort field and order
    // Skip sorting if sortBy is 'manual' to preserve drag and drop order
    if (sortBy !== 'manual') {
      filtered = [...filtered].sort((a, b) => {
        let aValue: any, bValue: any;
        
        // Get the values to compare
        switch (sortBy) {
          case 'rice_score':
            aValue = calculateRICEScore(a).score;
            bValue = calculateRICEScore(b).score;
            break;
          case 'reach':
            aValue = a.reach || 0;
            bValue = b.reach || 0;
            break;
          case 'impact':
            aValue = a.impact || 0;
            bValue = b.impact || 0;
            break;
          case 'confidence':
            aValue = a.confidence || 0;
            bValue = b.confidence || 0;
            break;
          case 'effort':
            aValue = a.effort || 0;
            bValue = b.effort || 0;
            break;
          case 'title':
            aValue = a.title || '';
            bValue = b.title || '';
            break;
          case 'created_at':
            aValue = new Date(a.created_at || 0);
            bValue = new Date(b.created_at || 0);
            break;
          default:
            aValue = a[sortBy] || 0;
            bValue = b[sortBy] || 0;
        }
        
        // Handle string comparison
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return sortOrder === 'asc' 
            ? aValue.localeCompare(bValue)
            : bValue.localeCompare(aValue);
        }
        
        // Handle numeric comparison
        if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }
    
    return filtered;
  }, [items, selectedFilter, sortBy, sortOrder]);

  // Get item counts for filters
  const getItemCount = (type: string) => {
    if (type === 'all') return items.length;
    return items.filter(item => item.item_type === type).length;
  };

  // Get sort label for display
  const getSortLabel = () => {
    switch (sortBy) {
      case 'manual':
        return 'Manual Order (Drag & Drop)';
      case 'rice_score':
        return sortOrder === 'desc' ? 'RICE Score (High to Low)' : 'RICE Score (Low to High)';
      case 'reach':
        return sortOrder === 'desc' ? 'Reach (High to Low)' : 'Reach (Low to High)';
      case 'impact':
        return sortOrder === 'desc' ? 'Impact (High to Low)' : 'Impact (Low to High)';
      case 'confidence':
        return sortOrder === 'desc' ? 'Confidence (High to Low)' : 'Confidence (Low to High)';
      case 'effort':
        return sortOrder === 'desc' ? 'Effort (High to Low)' : 'Effort (Low to High)';
      case 'title':
        return sortOrder === 'asc' ? 'Title (A-Z)' : 'Title (Z-A)';
      case 'created_at':
        return sortOrder === 'desc' ? 'Created Date (Newest)' : 'Created Date (Oldest)';
      default:
        return sortBy;
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (activeDropdown) {
        setActiveDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeDropdown]);

  const validateExcelRow = (row: any, rowIndex: number): { isValid: boolean; errors: string[]; item?: any } => {
    const errors: string[] = [];
    let item: any = {};

    // Skip instruction rows and empty rows
    const titleValue = row.Title || '';
    if (titleValue.includes('INSTRUCTIONS') || titleValue.includes('VALIDATION RULES') || titleValue.trim() === '') {
      return { isValid: true, errors: [], item: undefined };
    }

    // Title validation - Required
    if (!row.Title || typeof row.Title !== 'string' || row.Title.trim().length === 0) {
      errors.push(`Row ${rowIndex}: Title is required and must be text`);
    } else {
      item.title = row.Title.trim();
    }

    // Description validation - Optional
    if (row.Description && typeof row.Description === 'string') {
      item.description = row.Description.trim();
    } else {
      item.description = '';
    }

    // Type validation - Required, must be one of valid types
    const validTypes = ['story', 'feature', 'bug', 'task'];
    if (!row.Type || !validTypes.includes(row.Type.toLowerCase())) {
      errors.push(`Row ${rowIndex}: Type must be one of: ${validTypes.join(', ')}`);
    } else {
      item.item_type = row.Type.toLowerCase();
    }

    // Reach validation - Required, must be positive number
    const reach = parseFloat(row.Reach);
    if (!row.Reach || isNaN(reach) || reach <= 0) {
      errors.push(`Row ${rowIndex}: Reach must be a positive number`);
    } else {
      item.reach = reach;
    }

    // Impact validation - Required, must be 1, 2, or 3
    const impact = parseInt(row.Impact);
    if (!row.Impact || isNaN(impact) || ![1, 2, 3].includes(impact)) {
      errors.push(`Row ${rowIndex}: Impact must be 1 (Low), 2 (Medium), or 3 (High)`);
    } else {
      item.impact = impact;
    }

    // Confidence validation - Required, must be between 0-100
    const confidence = parseFloat(row.Confidence);
    if (!row.Confidence || isNaN(confidence) || confidence < 0 || confidence > 100) {
      errors.push(`Row ${rowIndex}: Confidence must be a number between 0 and 100`);
    } else {
      item.confidence = confidence / 100; // Convert to decimal
    }

    // Effort validation - Required, must be positive number
    const effort = parseFloat(row.Effort);
    if (!row.Effort || isNaN(effort) || effort <= 0) {
      errors.push(`Row ${rowIndex}: Effort must be a positive number`);
    } else {
      item.effort = effort;
    }

    // Due Date validation - Optional, must be valid date format
    const dueDateValue = row['Due Date'];
    if (dueDateValue && dueDateValue.trim() !== '') {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(dueDateValue.trim())) {
        errors.push(`Row ${rowIndex}: Due Date must be in YYYY-MM-DD format or empty`);
      } else {
        const date = new Date(dueDateValue);
        if (isNaN(date.getTime())) {
          errors.push(`Row ${rowIndex}: Due Date is not a valid date`);
        } else {
          item.due_date = dueDateValue.trim();
        }
      }
    } else {
      item.due_date = null;
    }

    return {
      isValid: errors.length === 0,
      errors,
      item: errors.length === 0 ? item : undefined
    };
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadErrors([]);
    setUploadSuccess('');

    try {
      const text = await file.text();
      const lines = text.split('\n').filter(line => line.trim() !== '');
      
      if (lines.length < 2) {
        setUploadErrors(['File must contain at least one data row (excluding header)']);
        return;
      }

      // Parse CSV
      const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
      const dataRows = lines.slice(1).map(line => {
        const values = line.split(',').map(v => v.replace(/"/g, '').trim());
        const row: any = {};
        headers.forEach((header, index) => {
          row[header] = values[index] || '';
        });
        return row;
      });

      // Validate all rows
      const allErrors: string[] = [];
      const validItems: any[] = [];
      
      dataRows.forEach((row, index) => {
        const validation = validateExcelRow(row, index + 2); // +2 because of header + 1-based indexing
        
        // Only collect errors for rows that should be processed
        const titleValue = row.Title || '';
        if (!titleValue.includes('INSTRUCTIONS') && 
            !titleValue.includes('VALIDATION RULES') && 
            titleValue.trim() !== '') {
          allErrors.push(...validation.errors);
          if (validation.isValid && validation.item) {
            validItems.push({
              ...validation.item,
              project_id: project.id,
              user_id: user.id
            });
          }
        }
      });

      if (allErrors.length > 0) {
        setUploadErrors(allErrors);
        return;
      }

      if (validItems.length === 0) {
        setUploadErrors(['No valid items found to upload']);
        return;
      }

      // Upload all valid items
      const uploadPromises = validItems.map(item => createProjectItem(item));
      const newItems = await Promise.all(uploadPromises);

      // Update state
      setItems(prev => [...newItems, ...prev]);
      
      // Update project items count
      await updateProject(project.id, {
        items_count: items.length + newItems.length
      });

      // Notify parent component
      if (onProjectUpdate) {
        onProjectUpdate();
      }

      setUploadSuccess(`Successfully uploaded ${newItems.length} items!`);
      
      // Clear file input
      e.target.value = '';

    } catch (error) {
      console.error('Error uploading Excel:', error);
      setUploadErrors(['Failed to process file. Please ensure it\'s a valid CSV file.']);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0e1a] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400">Loading project items...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0e1a] text-white">
      {/* Enhanced Header */}
      <div className="bg-[#1a1f2e] border-b border-[#2d3748] px-6 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            {/* Collapsible Sidebar Button */}
            {onToggleSidebar && (
              <button
                onClick={onToggleSidebar}
                className="p-3 rounded-xl bg-[#0d1117] hover:bg-[#1a1f2e] transition-all border border-[#2d3748]"
                title="Toggle Sidebar"
              >
                <MenuIcon />
              </button>
            )}
            <button
              onClick={onBack}
              className="p-3 rounded-xl bg-[#0d1117] hover:bg-[#1a1f2e] transition-all border border-[#2d3748]"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/>
              </svg>
            </button>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                {project.name}
              </h1>
              <p className="text-gray-400 mt-1">{project.description}</p>
              <div className="flex items-center gap-4 mt-2">
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-sm border border-blue-500/30">
                  {project.prioritization_model}
                </span>
                <span className="text-sm text-gray-400">
                  {project.tech_stack.slice(0, 3).join(' • ')}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowNewItem(true)}
              className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl transition-all transform hover:scale-105 shadow-lg"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
              </svg>
              New Item
            </button>
          </div>
        </div>
      </div>

      {/* Compact Table Container */}
      <div className="p-3">
        <div className="bg-[#1a1f2e] border border-[#2d3748] rounded-xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-[#2d3748] bg-gradient-to-r from-[#1a1f2e] to-[#0d1117]">
            <div className="flex items-center justify-between">
              {/* Quick Filters */}
              <div className="flex items-center gap-2">
                {[
                  { 
                    value: 'all', 
                    label: 'All', 
                    color: 'gray',
                    icon: (
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
                      </svg>
                    )
                  },
                  { 
                    value: 'story', 
                    label: 'Story', 
                    color: 'blue',
                    icon: (
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M18,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V4A2,2 0 0,0 18,2M6,4H18V20H6V4Z"/>
                      </svg>
                    )
                  },
                  { 
                    value: 'feature', 
                    label: 'Feature', 
                    color: 'green',
                    icon: (
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20M12,6A6,6 0 0,0 6,12A6,6 0 0,0 12,18A6,6 0 0,0 18,12A6,6 0 0,0 12,6Z"/>
                      </svg>
                    )
                  },
                  { 
                    value: 'bug', 
                    label: 'Bug', 
                    color: 'red',
                    icon: (
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M14,12H10V10H14M14,16H10V14H14M20,8H18V5H20M20,11H18V9H20M20,14H18V12H20M20,17H18V15H20M6,8H4V5H6M6,11H4V9H6M6,14H4V12H6M6,17H4V15H6M12,1C9.8,1 8,2.8 8,5V8H6V19A1,1 0 0,0 7,20H17A1,1 0 0,0 18,19V8H16V5C16,2.8 14.2,1 12,1M12,3A2,2 0 0,1 14,5V8H10V5A2,2 0 0,1 12,3Z"/>
                      </svg>
                    )
                  },
                  { 
                    value: 'task', 
                    label: 'Task', 
                    color: 'yellow',
                    icon: (
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M19,3H5C3.89,3 3,3.89 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M19,5V19H5V5H19M10,17L6,13L7.41,11.59L10,14.17L16.59,7.58L18,9L10,17Z"/>
                      </svg>
                    )
                  }
                ].map(filter => (
                  <button
                    key={filter.value}
                    onClick={() => setSelectedFilter(filter.value)}
                    className={`flex items-center gap-2 px-4 py-2 bg-gradient-to-r rounded-lg transition-all text-sm font-medium ${
                      selectedFilter === filter.value
                        ? `from-${filter.color}-500 to-${filter.color}-600 hover:from-${filter.color}-600 hover:to-${filter.color}-700 text-white shadow-lg`
                        : 'from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 text-white'
                    }`}
                  >
                    {filter.icon}
                    {filter.label}
                    <span className="text-xs opacity-75">({getItemCount(filter.value)})</span>
                  </button>
                ))}
              </div>
              
              <div className="flex items-center gap-3">
                <button
                  onClick={downloadExcel}
                  disabled={filteredItems.length === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:from-gray-500 disabled:to-gray-600 disabled:cursor-not-allowed text-white rounded-lg transition-all text-sm"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19,9H15V3H9V9H5L12,16L19,9M5,18V20H19V18H5Z"/>
                  </svg>
                  Download
                </button>
                <button
                  onClick={() => isAddingInline ? cancelInlineForm() : setIsAddingInline(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-lg transition-all text-sm"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
                  </svg>
                  Quick Add
                </button>
                
                {/* Sort Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setActiveDropdown(activeDropdown === 'sort' ? null : 'sort')}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 text-white rounded-lg transition-all text-sm font-medium"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M3,18H21V16H3V18M3,6V8H21V6H3M3,13H21V11H3V13Z"/>
                    </svg>
                    Sort by
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M7,10L12,15L17,10H7Z"/>
                    </svg>
                  </button>
                  
                  {activeDropdown === 'sort' && (
                    <div className="absolute right-0 mt-2 w-56 bg-[#1a1f2e] border border-[#2d3748] rounded-xl shadow-2xl z-50 overflow-hidden">
                      <div className="p-2">
                        <div className="text-xs font-medium text-gray-400 px-3 py-2 uppercase tracking-wider">
                          Sort Options
                        </div>
                        
                        {/* Manual Order - Always Available */}
                        <button
                          onClick={() => { setSortBy('manual'); setSortOrder('asc'); setActiveDropdown(null); }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                            sortBy === 'manual'
                              ? 'bg-blue-500/20 text-blue-300'
                              : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                          }`}
                        >
                          <span>Manual Drag & Drop</span>
                          {sortBy === 'manual' && (
                            <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M3,18H21V16H3V18M3,6V8H21V6H3M3,13H21V11H3V13Z"/>
                            </svg>
                          )}
                        </button>
                        
                        {/* RICE Model Options */}
                        {project.prioritization_model === 'RICE' && (
                          <>
                            {/* RICE Score */}
                            <button
                              onClick={() => { setSortBy('rice_score'); setSortOrder('desc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'rice_score' && sortOrder === 'desc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>RICE Score</span>
                              {sortBy === 'rice_score' && sortOrder === 'desc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,14L12,9L17,14H7Z"/>
                                </svg>
                              )}
                            </button>
                            
                            {/* Reach */}
                            <button
                              onClick={() => { setSortBy('reach'); setSortOrder('desc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'reach' && sortOrder === 'desc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>Reach</span>
                              {sortBy === 'reach' && sortOrder === 'desc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,14L12,9L17,14H7Z"/>
                                </svg>
                              )}
                            </button>
                            
                            {/* Impact */}
                            <button
                              onClick={() => { setSortBy('impact'); setSortOrder('desc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'impact' && sortOrder === 'desc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>Impact</span>
                              {sortBy === 'impact' && sortOrder === 'desc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,14L12,9L17,14H7Z"/>
                                </svg>
                              )}
                            </button>
                            
                            {/* Confidence */}
                            <button
                              onClick={() => { setSortBy('confidence'); setSortOrder('desc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'confidence' && sortOrder === 'desc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>Confidence</span>
                              {sortBy === 'confidence' && sortOrder === 'desc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,14L12,9L17,14H7Z"/>
                                </svg>
                              )}
                            </button>
                          </>
                        )}
                        
                        {/* MoSCoW Model Options */}
                        {project.prioritization_model === 'MoSCoW' && (
                          <>
                            {/* Priority Level */}
                            <button
                              onClick={() => { setSortBy('priority'); setSortOrder('asc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'priority' && sortOrder === 'asc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>Priority Level</span>
                              {sortBy === 'priority' && sortOrder === 'asc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,10L12,15L17,10H7Z"/>
                                </svg>
                              )}
                            </button>
                            
                            {/* Business Value */}
                            <button
                              onClick={() => { setSortBy('business_value'); setSortOrder('desc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'business_value' && sortOrder === 'desc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>Business Value</span>
                              {sortBy === 'business_value' && sortOrder === 'desc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,14L12,9L17,14H7Z"/>
                                </svg>
                              )}
                            </button>
                            
                            {/* Implementation Effort */}
                            <button
                              onClick={() => { setSortBy('implementation_effort'); setSortOrder('asc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'implementation_effort' && sortOrder === 'asc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>Implementation Effort</span>
                              {sortBy === 'implementation_effort' && sortOrder === 'asc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,10L12,15L17,10H7Z"/>
                                </svg>
                              )}
                            </button>
                            
                            {/* Risk Level */}
                            <button
                              onClick={() => { setSortBy('risk_level'); setSortOrder('asc'); setActiveDropdown(null); }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                                sortBy === 'risk_level' && sortOrder === 'asc'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                              }`}
                            >
                              <span>Risk Level</span>
                              {sortBy === 'risk_level' && sortOrder === 'asc' && (
                                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M7,10L12,15L17,10H7Z"/>
                                </svg>
                              )}
                            </button>
                          </>
                        )}
                        
                        {/* Common Options - Always Available */}
                        <div className="border-t border-[#2d3748] my-2"></div>
                        <button
                          onClick={() => { setSortBy('title'); setSortOrder('asc'); setActiveDropdown(null); }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                            sortBy === 'title' && sortOrder === 'asc'
                              ? 'bg-blue-500/20 text-blue-300'
                              : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                          }`}
                        >
                          <span>Title (A-Z)</span>
                          {sortBy === 'title' && sortOrder === 'asc' && (
                            <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M7,10L12,15L17,10H7Z"/>
                            </svg>
                          )}
                        </button>
                        
                        {/* Created Date */}
                        <button
                          onClick={() => { setSortBy('created_at'); setSortOrder('desc'); setActiveDropdown(null); }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-sm ${
                            sortBy === 'created_at' && sortOrder === 'desc'
                              ? 'bg-blue-500/20 text-blue-300'
                              : 'hover:bg-[#2d3748] text-gray-300 hover:text-white'
                          }`}
                        >
                          <span>Created Date</span>
                          {sortBy === 'created_at' && sortOrder === 'desc' && (
                            <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M7,14L12,9L17,14H7Z"/>
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Inline Quick Add Form */}
          {isAddingInline && (
            <div className="border-b border-[#2d3748]/50 bg-gradient-to-r from-[#0d1117]/50 to-[#1a1f2e]/50 p-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg">
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
                  </svg>
                </div>
                <h3 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                  Quick Add Item
                </h3>
                <button
                  onClick={cancelInlineForm}
                  className="ml-auto p-2 rounded-lg bg-[#0d1117] hover:bg-[#1a1f2e] transition-all border border-[#2d3748]"
                >
                  <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-2 text-gray-300">Title *</label>
                  <input
                    type="text"
                    value={inlineFormData.title}
                    onChange={(e) => handleInlineFormChange('title', e.target.value)}
                    className={`w-full px-3 py-2 bg-[#0d1117] border rounded-lg focus:outline-none focus:border-blue-500 transition-colors text-sm ${
                      inlineErrors.title ? 'border-red-500' : 'border-[#2d3748]'
                    }`}
                    placeholder="Item title"
                  />
                  {inlineErrors.title && (
                    <p className="text-red-400 text-xs mt-1">{inlineErrors.title}</p>
                  )}
                </div>

                {/* Dynamic Model Fields */}
                {modelConfig.fields.map((field) => (
                  <div key={field.name}>
                    <label className="block text-xs font-medium mb-2 text-gray-300">
                      {field.label} {field.required && '*'}
                    </label>
                    {field.type === 'select' ? (
                      <select
                        value={inlineFormData[field.name]}
                        onChange={(e) => handleInlineFormChange(field.name, e.target.value)}
                        className={`w-full px-3 py-2 bg-[#0d1117] border rounded-lg focus:outline-none focus:border-blue-500 transition-colors text-sm ${
                          inlineErrors[field.name] ? 'border-red-500' : 'border-[#2d3748]'
                        }`}
                      >
                        <option value="">Select</option>
                        {field.options?.map((option) => (
                          <option key={typeof option === 'string' ? option : option.value} value={typeof option === 'string' ? option : option.value}>
                            {typeof option === 'string' ? option : option.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        value={inlineFormData[field.name]}
                        onChange={(e) => handleInlineFormChange(field.name, e.target.value)}
                        className={`w-full px-3 py-2 bg-[#0d1117] border rounded-lg focus:outline-none focus:border-blue-500 transition-colors text-sm ${
                          inlineErrors[field.name] ? 'border-red-500' : 'border-[#2d3748]'
                        }`}
                        placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
                      />
                    )}
                    {inlineErrors[field.name] && (
                      <p className="text-red-400 text-xs mt-1">{inlineErrors[field.name]}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-3 mt-4">
                <button
                  onClick={handleInlineSubmit}
                  className="px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-lg transition-all text-sm font-medium"
                >
                  Add Item
                </button>
                <button
                  onClick={cancelInlineForm}
                  className="px-4 py-2 bg-[#0d1117] hover:bg-[#1a1f2e] text-gray-300 rounded-lg transition-all text-sm border border-[#2d3748]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {items.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-blue-500/30">
                <svg className="w-10 h-10 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14l-5-5 1.41-1.41L12 14.17l3.59-3.59L17 12l-5 5z"/>
                </svg>
              </div>
              <h3 className="text-2xl font-bold mb-3 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                No items yet
              </h3>
              <p className="text-gray-400 mb-6 max-w-md mx-auto">
                Start by adding your first item to prioritize using the RICE framework
              </p>
              <button
                onClick={() => setShowNewItem(true)}
                className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl transition-all transform hover:scale-105 shadow-lg"
              >
                Add First Item
              </button>
            </div>
          ) : (
            <DynamicTable
              items={filteredItems}
              project={project}
              onOpenItemModal={openItemModal}
              onEditItem={(item) => {
                // TODO: Implement edit functionality
                console.log('Edit item:', item);
              }}
              onDeleteItem={(item) => {
                openDeleteModal(item);
              }}
              dragOverIndex={dragOverIndex}
              draggedItem={draggedItem}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onDragEnd={handleDragEnd}
            />
          )}
        </div>
      </div>

      {/* Enhanced New Item Modal */}
      {showNewItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#1a1f2e] border border-[#2d3748] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6 border-b border-[#2d3748] bg-gradient-to-r from-[#1a1f2e] to-[#0d1117]">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                  Add New Item
                </h2>
                <button
                  onClick={() => setShowNewItem(false)}
                  className="p-2 rounded-xl bg-[#0d1117] hover:bg-[#1a1f2e] transition-all border border-[#2d3748]"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateItem} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-300">Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  className={`w-full px-4 py-3 bg-[#0d1117] border rounded-xl focus:outline-none focus:border-blue-500 transition-colors ${
                    errors.title ? 'border-red-500' : 'border-[#2d3748]'
                  }`}
                  placeholder="Enter item title"
                />
                {errors.title && (
                  <p className="text-red-400 text-sm mt-1">{errors.title}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-gray-300">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                  rows={3}
                  placeholder="Enter item description"
                />
              </div>

              {/* AI Scoring Button */}
              <div className="flex items-center gap-4 mb-6">
                {aiSuggestions && (
                  <div className="text-sm text-green-400 flex items-center gap-2">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    AI scores calculated and applied
                  </div>
                )}
              </div>

              {/* AI Reasoning Display */}
              {aiSuggestions && (
                <div className="mb-6 p-4 bg-purple-900/20 border border-purple-600/30 rounded-lg">
                  <h4 className="text-sm font-semibold text-purple-300 mb-3 flex items-center gap-2">
                    <span className="text-lg">🧠</span>
                    AI Analysis & Reasoning
                  </h4>
                  <div className="space-y-2 text-sm">
                    {Object.entries(aiSuggestions.reasoning).map(([key, reasoning]) => (
                      <div key={key} className="flex gap-2">
                        <span className="text-purple-400 capitalize font-medium">{key}:</span>
                        <span className="text-gray-300">{reasoning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Dynamic Form Fields Based on Prioritization Model */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-white mb-4">
                  {modelConfig.name} Parameters
                </h3>
                <p className="text-sm text-gray-400 mb-4">
                  {modelConfig.description}
                </p>
                <DynamicFormFields
                  modelConfig={modelConfig}
                  formData={formData}
                  setFormData={setFormData}
                  errors={errors}
                />
              </div>

              {/* Additional Fields */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Due Date</label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
                    className={`w-full px-4 py-3 bg-[#0d1117] border rounded-xl focus:outline-none focus:border-blue-500 transition-colors ${
                      errors.dueDate ? 'border-red-500' : 'border-[#2d3748]'
                    }`}
                    min={new Date().toISOString().split('T')[0]} // Set min date to today
                  />
                  {errors.dueDate && (
                    <p className="text-red-400 text-sm mt-1">{errors.dueDate}</p>
                  )}
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Item Type</label>
                  <select
                    value={formData.itemType}
                    onChange={(e) => setFormData(prev => ({ ...prev, itemType: e.target.value }))}
                    className="w-full px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                  >
                    <option value="story">Story</option>
                    <option value="bug">Bug</option>
                    <option value="feature">Feature</option>
                    <option value="task">Task</option>
                    <option value="improvement">Improvement</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowNewItem(false)}
                  className="flex-1 px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl hover:bg-[#1a1f2e] transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl transition-all transform hover:scale-105 shadow-lg"
                >
                  Add Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enhanced Excel Upload Modal */}
      {showExcelUpload && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#1a1f2e] border border-[#2d3748] rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="p-4 border-b border-[#2d3748] bg-gradient-to-r from-[#1a1f2e] to-[#0d1117]">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
                  Excel Upload
                </h2>
                <button
                  onClick={() => {
                    setShowExcelUpload(false);
                    setUploadErrors([]);
                    setUploadSuccess('');
                  }}
                  className="p-2 rounded-lg bg-[#0d1117] hover:bg-[#1a1f2e] transition-all border border-[#2d3748]"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Instructions */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                <h3 className="text-sm font-semibold text-blue-400 mb-2">How to Upload:</h3>
                <ol className="space-y-1 text-xs text-gray-300">
                  <li>1. Download the sample template</li>
                  <li>2. Fill your data following validation rules</li>
                  <li>3. Upload your completed CSV file</li>
                  <li>4. Review any validation errors</li>
                </ol>
              </div>

              {/* Download Sample Button */}
              <div className="text-center">
                <button
                  onClick={downloadSampleExcel}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-lg transition-all transform hover:scale-105 shadow-lg text-sm"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/>
                  </svg>
                  Download Sample Template
                </button>
                <p className="text-xs text-gray-400 mt-1">Includes instructions and examples</p>
              </div>

              {/* Upload Section */}
              <div className="border-2 border-dashed border-[#2d3748] rounded-lg p-6 text-center hover:border-blue-500/50 transition-colors">
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleExcelUpload}
                  className="hidden"
                  id="excel-upload"
                />
                <label htmlFor="excel-upload" className="cursor-pointer">
                  <div className="w-12 h-12 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-xl flex items-center justify-center mx-auto mb-3 border border-green-500/30">
                    <svg className="w-6 h-6 text-green-400" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/>
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-white mb-1">
                    Click to upload or drag and drop
                  </p>
                  <p className="text-xs text-gray-400">
                    CSV files only (Max 10MB)
                  </p>
                </label>
              </div>

              {/* Validation Rules */}
              <div className="bg-[#0d1117] border border-[#2d3748] rounded-lg p-3">
                <h4 className="text-xs font-semibold text-gray-300 mb-2">Validation Rules:</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full"></div>
                    <span className="text-gray-400">Title: Required text</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full"></div>
                    <span className="text-gray-400">Type: story/feature/bug/task</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full"></div>
                    <span className="text-gray-400">Reach: Positive number</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full"></div>
                    <span className="text-gray-400">Impact: 1, 2, or 3</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full"></div>
                    <span className="text-gray-400">Confidence: 0-100</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-orange-400 rounded-full"></div>
                    <span className="text-gray-400">Due Date: YYYY-MM-DD (optional)</span>
                  </div>
                </div>
              </div>

              {/* Error Messages */}
              {uploadErrors.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-red-400 mb-2">
                    Validation Errors ({uploadErrors.length}):
                  </h4>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {uploadErrors.map((error, index) => (
                      <p key={index} className="text-xs text-red-300">
                        • {error}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Success Message */}
              {uploadSuccess && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-green-400 mb-1">
                    Upload Successful!
                  </h4>
                  <p className="text-xs text-green-300">{uploadSuccess}</p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[#2d3748] bg-[#0d1117]">
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setShowExcelUpload(false);
                    setUploadErrors([]);
                    setUploadSuccess('');
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 text-white rounded-lg transition-all text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && itemToDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#1a1f2e] border border-[#2d3748] rounded-2xl max-w-md w-full shadow-2xl">
            <div className="p-6 border-b border-[#2d3748] bg-gradient-to-r from-[#1a1f2e] to-[#0d1117]">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent">
                  Delete Item
                </h2>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="p-2 rounded-xl bg-[#0d1117] hover:bg-[#1a1f2e] transition-all border border-[#2d3748]"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6">
              <div className="mb-6">
                <div className="w-16 h-16 bg-red-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-red-500/30">
                  <svg className="w-8 h-8 text-red-400" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                  </svg>
                </div>
                
                <h3 className="text-xl font-semibold text-white mb-2 text-center">
                  Are you sure you want to delete this item?
                </h3>
                
                <div className="bg-[#0d1117] border border-[#2d3748] rounded-lg p-4 mb-4">
                  <p className="font-medium text-white mb-1">{itemToDelete.title}</p>
                  <p className="text-sm text-gray-400">{itemToDelete.description}</p>
                </div>
                
                <p className="text-gray-400 text-center">
                  This action cannot be undone. The item will be permanently deleted from the project.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl hover:bg-[#1a1f2e] transition-all"
                >
                  No, Keep Item
                </button>
                <button
                  onClick={handleDeleteItem}
                  className="flex-1 px-4 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-all"
                >
                  Yes, Delete Item
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Item Details Modal */}
      {showItemModal && selectedItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#1a1f2e] border border-[#2d3748] rounded-2xl max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-[#2d3748] bg-gradient-to-r from-[#1a1f2e] to-[#0d1117]">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                  Item Details
                </h2>
                <button
                  onClick={closeItemModal}
                  className="p-2 rounded-xl bg-[#0d1117] hover:bg-[#1a1f2e] transition-all border border-[#2d3748]"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Title</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-white">
                    {selectedItem.title}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Type</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl">
                    <span className={`px-3 py-1 rounded-lg text-sm font-bold border ${
                      selectedItem.item_type === 'story' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
                      selectedItem.item_type === 'bug' ? 'bg-red-500/20 text-red-400 border-red-500/30' :
                      selectedItem.item_type === 'feature' ? 'bg-green-500/20 text-green-400 border-green-500/30' :
                      selectedItem.item_type === 'task' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' :
                      'bg-purple-500/20 text-purple-400 border-purple-500/30'
                    }`}>
                      {selectedItem.item_type || 'story'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-gray-300">Description</label>
                <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-white min-h-[80px]">
                  {selectedItem.description || 'No description provided'}
                </div>
              </div>

              {/* Dynamic Model Fields */}
              <DynamicItemDetails 
                item={selectedItem}
                project={project}
              />

              {/* Created Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Created Date</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-white">
                    {new Date(selectedItem.created_at).toLocaleDateString()}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Last Updated</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-white">
                    {new Date(selectedItem.updated_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-[#2d3748] bg-[#0d1117]">
              <div className="flex justify-end">
                <button
                  onClick={closeItemModal}
                  className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
