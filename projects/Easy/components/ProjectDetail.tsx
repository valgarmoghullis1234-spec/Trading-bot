import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Project, createProjectItem, getProjectItems, ProjectItem, updateProject } from '../lib/projects';
import { supabase } from '../lib/supabase';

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
  const [inlineFormData, setInlineFormData] = useState({
    title: '',
    description: '',
    reach: '',
    impact: '',
    confidence: '',
    effort: '',
    itemType: 'story'
  });
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [draggedItem, setDraggedItem] = useState<ProjectItem | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [showItemModal, setShowItemModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ProjectItem | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [uploadSuccess, setUploadSuccess] = useState<string>('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    reach: '',
    impact: '',
    confidence: '',
    effort: '',
    dueDate: '',
    itemType: 'story'
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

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

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Create item form submitted');
    console.log('Form data:', formData);
    
    if (validateForm()) {
      console.log('Form validation passed');
      try {
        if (!user) throw new Error('User not authenticated');
        
        console.log('User authenticated:', user.id);
        
        // Convert impact to numeric value
        const impactMap: { [key: string]: number } = {
          'low': 1,
          'medium': 2,
          'high': 3
        };
        
        // Convert confidence to decimal
        const confidenceValue = parseFloat(formData.confidence) / 100;
        
        console.log('Creating item with data:', {
          title: formData.title,
          description: formData.description,
          reach: parseInt(formData.reach),
          impact: impactMap[formData.impact],
          confidence: confidenceValue,
          effort: parseInt(formData.effort),
          project_id: project.id,
          user_id: user.id,
          due_date: formData.dueDate,
          item_type: formData.itemType
        });
        
        const newItem = await createProjectItem({
          title: formData.title,
          description: formData.description,
          reach: parseInt(formData.reach),
          impact: impactMap[formData.impact],
          confidence: confidenceValue,
          effort: parseInt(formData.effort),
          project_id: project.id,
          user_id: user.id,
          due_date: formData.dueDate,
          item_type: formData.itemType
        });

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
        setFormData({
          title: '',
          description: '',
          reach: '',
          impact: '',
          confidence: '',
          effort: '',
          dueDate: '',
          itemType: 'story'
        });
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
    
    if (!formData.title.trim()) {
      newErrors.title = 'Item title is required';
    }
    
    if (!formData.reach || isNaN(parseFloat(formData.reach)) || parseFloat(formData.reach) < 0 || !Number.isInteger(parseFloat(formData.reach))) {
      newErrors.reach = 'Valid whole number for reach is required';
    }
    
    if (!formData.impact) {
      newErrors.impact = 'Impact level is required';
    }
    
    if (!formData.confidence) {
      newErrors.confidence = 'Confidence level is required';
    }
    
    if (!formData.effort || isNaN(parseFloat(formData.effort)) || parseFloat(formData.effort) < 0 || !Number.isInteger(parseFloat(formData.effort))) {
      newErrors.effort = 'Valid whole number for effort is required';
    }
    
    // Validate due date is in the future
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
    return `${Math.round(confidence * 100)}%`;
  };

  const calculateRICEScore = (item: ProjectItem) => {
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
    
    if (!inlineFormData.reach || isNaN(parseFloat(inlineFormData.reach)) || parseFloat(inlineFormData.reach) < 0 || !Number.isInteger(parseFloat(inlineFormData.reach))) {
      newErrors.reach = 'Valid whole number required';
    }
    
    if (!inlineFormData.impact) {
      newErrors.impact = 'Impact level is required';
    }
    
    if (!inlineFormData.confidence) {
      newErrors.confidence = 'Confidence level is required';
    }
    
    if (!inlineFormData.effort || isNaN(parseFloat(inlineFormData.effort)) || parseFloat(inlineFormData.effort) < 0 || !Number.isInteger(parseFloat(inlineFormData.effort))) {
      newErrors.effort = 'Valid whole number required';
    }
    
    setInlineErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInlineSubmit = async () => {
    if (!validateInlineForm()) {
      return;
    }

    try {
      if (!user) throw new Error('User not authenticated');
      
      // Convert impact to numeric value
      const impactMap: { [key: string]: number } = {
        'low': 1,
        'medium': 2,
        'high': 3
      };
      
      // Convert confidence to decimal
      const confidenceValue = parseFloat(inlineFormData.confidence) / 100;
      
      const newItem = await createProjectItem({
        title: inlineFormData.title,
        description: inlineFormData.description,
        reach: parseInt(inlineFormData.reach),
        impact: impactMap[inlineFormData.impact],
        confidence: confidenceValue,
        effort: parseInt(inlineFormData.effort),
        project_id: project.id,
        user_id: user.id,
        item_type: inlineFormData.itemType
      });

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
    
    const draggedIndex = items.findIndex(item => item.id === draggedItem.id);
    if (draggedIndex === dropIndex) return;
    
    // Reorder items
    const newItems = [...items];
    newItems.splice(draggedIndex, 1);
    newItems.splice(dropIndex, 0, draggedItem);
    
    setItems(newItems);
    setDraggedItem(null);
    
    // TODO: Save new order to database
    // This would require adding a position/order column to the database
    console.log('Items reordered:', newItems.map((item, index) => ({ id: item.id, position: index })));
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverIndex(null);
  };

  // Filter items based on selected filter
  const filteredItems = selectedFilter === 'all' 
    ? items 
    : items.filter(item => item.item_type === selectedFilter);

  // Get item counts for filters
  const getItemCount = (type: string) => {
    if (type === 'all') return items.length;
    return items.filter(item => item.item_type === type).length;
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
              onClick={() => setShowExcelUpload(true)}
              className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white rounded-xl transition-all transform hover:scale-105 shadow-lg"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/>
              </svg>
              Excel Upload
            </button>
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
                        <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20M12,6A6,6 0 0,0 6,12A6,6 0 0,0 12,18A6,6 0 0,0 18,12A6,6 0 0,0 12,Z"/>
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
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-lg text-sm border border-blue-500/30">
                  RICE Scoring
                </span>
                <span className="text-gray-400 text-sm">
                  Sorted by priority
                </span>
              </div>
            </div>
          </div>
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
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#0d1117] border-b border-[#2d3748]">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-400">Item Name</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-400">Description</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-400">Type</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-400">Reach</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-400">Impact</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-400">Confidence</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-400">Effort</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-400">RICE Score</th>
                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2d3748]">
                  {filteredItems.map((item, index) => (
                    <tr 
                      key={item.id} 
                      className={`hover:bg-[#0d1117]/50 transition-colors group cursor-move ${
                        dragOverIndex === index ? 'bg-blue-500/10 border-t-2 border-blue-500' : ''
                      } ${draggedItem?.id === item.id ? 'opacity-50' : ''}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, index)}
                      onDragEnd={handleDragEnd}
                    >
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded flex items-center justify-center border border-blue-500/30 cursor-grab active:cursor-grabbing">
                            <svg className="w-2.5 h-2.5 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6V7l-5 5 5 5v-3h3v-4zm14 2l-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H7l5 5 5-5h-3v-3z"/>
                            </svg>
                          </div>
                          <span className="text-xs font-bold text-blue-400">{index + 1}</span>
                          <p className="font-medium text-white group-hover:text-blue-400 transition-colors text-xs truncate max-w-[150px] cursor-pointer hover:underline"
                           onClick={() => openItemModal(item)}>
                            {item.title}
                          </p>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <p className="text-xs text-gray-400 truncate max-w-[100px]">{item.description}</p>
                      </td>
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
                      <td className="px-3 py-2 text-center">
                        <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-400 rounded text-xs border border-blue-500/30">
                          {item.reach}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className="px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded text-xs border border-purple-500/30">
                          {getImpactLabel(item.impact)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className="px-1.5 py-0.5 bg-green-500/20 text-green-400 rounded text-xs border border-green-500/30">
                          {getConfidenceLabel(item.confidence)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className="px-1.5 py-0.5 bg-orange-500/20 text-orange-400 rounded text-xs border border-orange-500/30">
                          {item.effort}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        {(() => {
                          const riceScore = calculateRICEScore(item);
                          return (
                            <div className="flex items-center justify-center gap-1">
                              <span className={`px-2 py-0.5 bg-gradient-to-r ${getUrgencyColor(riceScore.urgencyLevel)} text-white rounded text-xs font-bold ${
                                riceScore.hasUrgency ? 'shadow-sm' : ''
                              }`}>
                                {riceScore.score}
                              </span>
                              {riceScore.hasUrgency && (
                                <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" title="Urgency applied"></div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="relative">
                          <button 
                            onClick={() => setActiveDropdown(activeDropdown === item.id ? null : item.id)}
                            className="p-0.5 rounded hover:bg-[#0d1117] transition-colors group"
                          >
                            <svg className="w-3.5 h-3.5 text-gray-400 group-hover:text-white" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/>
                            </svg>
                          </button>
                          
                          {activeDropdown === item.id && (
                            <div className="absolute right-0 top-full mt-1 w-48 bg-[#1a1f2e] border border-[#2d3748] rounded-lg shadow-lg z-50">
                              <button
                                onClick={() => openDeleteModal(item)}
                                className="w-full px-4 py-3 text-left text-red-400 hover:bg-[#0d1117] transition-colors flex items-center gap-3"
                              >
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                                </svg>
                                Delete Item
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  
                  {/* Inline Add Form Row */}
                  {isAddingInline && (
                    <tr className="bg-[#0d1117]/30">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-lg flex items-center justify-center border border-green-500/30">
                            <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
                            </svg>
                          </div>
                          <input
                            type="text"
                            placeholder="Item title..."
                            value={inlineFormData.title}
                            onChange={(e) => handleInlineFormChange('title', e.target.value)}
                            className={`flex-1 px-3 py-2 bg-[#1a1f2e] border rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 ${
                              inlineErrors.title ? 'border-red-500' : 'border-[#2d3748]'
                            }`}
                          />
                        </div>
                        {inlineErrors.title && (
                          <p className="text-red-400 text-xs mt-1 ml-11">{inlineErrors.title}</p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          placeholder="Description..."
                          value={inlineFormData.description}
                          onChange={(e) => handleInlineFormChange('description', e.target.value)}
                          className="w-full px-3 py-2 bg-[#1a1f2e] border border-[#2d3748] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-500"
                        />
                      </td>
                      <td className="px-6 py-4 text-center">
                        <select
                          value={inlineFormData.itemType}
                          onChange={(e) => handleInlineFormChange('itemType', e.target.value)}
                          className="px-3 py-2 bg-[#1a1f2e] border border-[#2d3748] rounded-lg text-white focus:outline-none focus:border-blue-500"
                        >
                          <option value="story">Story</option>
                          <option value="bug">Bug</option>
                          <option value="feature">Feature</option>
                          <option value="task">Task</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <input
                          type="number"
                          placeholder="0"
                          value={inlineFormData.reach}
                          onChange={(e) => handleInlineFormChange('reach', e.target.value)}
                          className={`w-20 px-3 py-2 bg-[#1a1f2e] border rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 text-center ${
                            inlineErrors.reach ? 'border-red-500' : 'border-[#2d3748]'
                          }`}
                        />
                        {inlineErrors.reach && (
                          <p className="text-red-400 text-xs mt-1">{inlineErrors.reach}</p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <select
                          value={inlineFormData.impact}
                          onChange={(e) => handleInlineFormChange('impact', e.target.value)}
                          className={`px-3 py-2 bg-[#1a1f2e] border rounded-lg text-white focus:outline-none focus:border-blue-500 ${
                            inlineErrors.impact ? 'border-red-500' : 'border-[#2d3748]'
                          }`}
                        >
                          <option value="">Select</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                        {inlineErrors.impact && (
                          <p className="text-red-400 text-xs mt-1">{inlineErrors.impact}</p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <select
                          value={inlineFormData.confidence}
                          onChange={(e) => handleInlineFormChange('confidence', e.target.value)}
                          className={`px-3 py-2 bg-[#1a1f2e] border rounded-lg text-white focus:outline-none focus:border-blue-500 ${
                            inlineErrors.confidence ? 'border-red-500' : 'border-[#2d3748]'
                          }`}
                        >
                          <option value="">Select</option>
                          <option value="50">50%</option>
                          <option value="75">75%</option>
                          <option value="85">85%</option>
                          <option value="95">95%</option>
                          <option value="100">100%</option>
                        </select>
                        {inlineErrors.confidence && (
                          <p className="text-red-400 text-xs mt-1">{inlineErrors.confidence}</p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <input
                          type="number"
                          placeholder="0"
                          value={inlineFormData.effort}
                          onChange={(e) => handleInlineFormChange('effort', e.target.value)}
                          className={`w-20 px-3 py-2 bg-[#1a1f2e] border rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 text-center ${
                            inlineErrors.effort ? 'border-red-500' : 'border-[#2d3748]'
                          }`}
                        />
                        {inlineErrors.effort && (
                          <p className="text-red-400 text-xs mt-1">{inlineErrors.effort}</p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="px-4 py-2 bg-gradient-to-r from-green-500/20 to-emerald-500/20 text-green-400 rounded-xl text-sm font-bold border border-green-500/30">
                          Calculated
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={handleInlineSubmit}
                            className="px-3 py-1 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors text-sm"
                          >
                            Save
                          </button>
                          <button
                            onClick={cancelInlineForm}
                            className="px-3 py-1 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors text-sm"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Reach *</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formData.reach}
                    onChange={(e) => setFormData(prev => ({ ...prev, reach: e.target.value }))}
                    className={`w-full px-4 py-3 bg-[#0d1117] border rounded-xl focus:outline-none focus:border-blue-500 transition-colors ${
                      errors.reach ? 'border-red-500' : 'border-[#2d3748]'
                    }`}
                    placeholder="0"
                  />
                  {errors.reach && (
                    <p className="text-red-400 text-sm mt-1">{errors.reach}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Impact *</label>
                  <select
                    value={formData.impact}
                    onChange={(e) => setFormData(prev => ({ ...prev, impact: e.target.value }))}
                    className={`w-full px-4 py-3 bg-[#0d1117] border rounded-xl focus:outline-none focus:border-blue-500 transition-colors ${
                      errors.impact ? 'border-red-500' : 'border-[#2d3748]'
                    }`}
                  >
                    <option value="">Select Impact</option>
                    <option value="low">Low (1)</option>
                    <option value="medium">Medium (2)</option>
                    <option value="high">High (3)</option>
                  </select>
                  {errors.impact && (
                    <p className="text-red-400 text-sm mt-1">{errors.impact}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Confidence *</label>
                  <select
                    value={formData.confidence}
                    onChange={(e) => setFormData(prev => ({ ...prev, confidence: e.target.value }))}
                    className={`w-full px-4 py-3 bg-[#0d1117] border rounded-xl focus:outline-none focus:border-blue-500 transition-colors ${
                      errors.confidence ? 'border-red-500' : 'border-[#2d3748]'
                    }`}
                  >
                    <option value="">Select Confidence</option>
                    <option value="25">25%</option>
                    <option value="50">50%</option>
                    <option value="75">75%</option>
                    <option value="100">100%</option>
                  </select>
                  {errors.confidence && (
                    <p className="text-red-400 text-sm mt-1">{errors.confidence}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Effort *</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formData.effort}
                    onChange={(e) => setFormData(prev => ({ ...prev, effort: e.target.value }))}
                    className={`w-full px-4 py-3 bg-[#0d1117] border rounded-xl focus:outline-none focus:border-blue-500 transition-colors ${
                      errors.effort ? 'border-red-500' : 'border-[#2d3748]'
                    }`}
                    placeholder="0"
                  />
                  {errors.effort && (
                    <p className="text-red-400 text-sm mt-1">{errors.effort}</p>
                  )}
                </div>
              </div>

              {/* New Fields */}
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

              {/* RICE Components */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Reach</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-center">
                    <span className="text-white font-bold">{selectedItem.reach}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Impact</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-center">
                    <span className="text-white font-bold">{getImpactLabel(selectedItem.impact)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Confidence</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-center">
                    <span className="text-white font-bold">{getConfidenceLabel(selectedItem.confidence)}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Effort</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-center">
                    <span className="text-white font-bold">{selectedItem.effort}</span>
                  </div>
                </div>
              </div>

              {/* Due Date and RICE Score */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Due Date</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl text-white">
                    {selectedItem.due_date ? new Date(selectedItem.due_date).toLocaleDateString() : 'No due date set'}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">RICE Score</label>
                  <div className="px-4 py-3 bg-[#0d1117] border border-[#2d3748] rounded-xl">
                    {(() => {
                      const riceScore = calculateRICEScore(selectedItem);
                      return (
                        <div className="flex items-center justify-center gap-2">
                          <span className={`px-3 py-1 bg-gradient-to-r ${getUrgencyColor(riceScore.urgencyLevel)} text-white rounded-lg text-sm font-bold`}>
                            {riceScore.score}
                          </span>
                          {riceScore.hasUrgency && (
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse"></div>
                              <span className="text-xs text-orange-400">Urgency Applied</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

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
