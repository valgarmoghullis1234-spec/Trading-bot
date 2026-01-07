// AI Scoring Service for All Prioritization Models
// Uses Gemini API to automatically calculate scores based on item descriptions and project context

interface AIScoreRequest {
  title: string;
  description: string;
  model: 'RICE' | 'MoSCoW' | 'ICE' | 'Value vs Effort' | 'Custom';
  projectContext?: {
    name: string;
    description?: string;
    app_type?: string;
    business_model?: string;
    technology_stack?: string[];
  };
}

interface AIScoreResponse {
  scores: {
    [key: string]: number | string;
  };
  reasoning: {
    [key: string]: string;
  };
  confidence: number;
  model_specific: {
    RICE?: {
      reach: number;
      impact: 'low' | 'medium' | 'high';
      confidence: number;
      effort: number;
    };
    MoSCoW?: {
      priority: 'must' | 'should' | 'could' | 'wont';
      businessValue: 'high' | 'medium' | 'low';
      userImpact: 'high' | 'medium' | 'low';
      effort: 'high' | 'medium' | 'low';
    };
    ICE?: {
      impact: number; // 1-5
      confidence: number; // 1-5
      ease: number; // 1-5
    };
    'Value vs Effort'?: {
      value: number; // 1-100
      effort: number; // 1-100
    };
    Custom?: {
      value: number; // 1-100
      effort: number; // 1-100
      strategic: 'low' | 'medium' | 'high';
    };
  };
}

export const calculateAIScore = async (request: AIScoreRequest): Promise<AIScoreResponse> => {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    throw new Error('Gemini API key not configured');
  }

  const prompt = generatePrompt(request);
  
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }]
      })
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`);
    }

    const data = await response.json();
    const text = data.candidates[0]?.content?.parts[0]?.text;
    
    if (!text) {
      throw new Error('No response from AI');
    }

    return parseAIResponse(text, request.model);
  } catch (error) {
    console.error('AI scoring error:', error);
    throw new Error('Failed to calculate AI score');
  }
};

const generatePrompt = (request: AIScoreRequest): string => {
  const { title, description, model, projectContext } = request;
  
  let contextInfo = '';
  if (projectContext) {
    contextInfo = `
Project Context:
- Name: ${projectContext.name}
- Description: ${projectContext.description || 'Not specified'}
- App Type: ${projectContext.app_type || 'Not specified'}
- Business Model: ${projectContext.business_model || 'Not specified'}
- Technology Stack: ${projectContext.technology_stack?.join(', ') || 'Not specified'}
`;
  }

  const modelPrompts = {
    'RICE': `
You are a product management expert. Calculate RICE scores for the following feature:

${contextInfo}
Feature Details:
- Title: ${title}
- Description: ${description}

Please analyze this feature and provide RICE values:

1. REACH (0-10000+): How many users will this impact per month?
2. IMPACT (1-3): How much will this impact individual users? (1=Low, 2=Medium, 3=High) - RETURN AS NUMBER
3. CONFIDENCE (25-100%): How confident are you about these estimates?
4. EFFORT (1-52+): How many person-weeks will this require?

Consider the project context and be realistic but optimistic. Provide your response as a JSON object:

{
  "reach": number,
  "impact": number, // Return 1, 2, or 3 (not strings)
  "confidence": number,
  "effort": number,
  "reasoning": {
    "reach": "explanation",
    "impact": "explanation",
    "confidence": "explanation", 
    "effort": "explanation"
  }
}`,

    'MoSCoW': `
You are a product management expert. Analyze this feature using MoSCoW prioritization:

${contextInfo}
Feature Details:
- Title: ${title}
- Description: ${description}

Please provide MoSCoW analysis:

1. PRIORITY LEVEL: must, should, could, or wont
2. BUSINESS VALUE: high, medium, or low
3. USER IMPACT: high, medium, or low  
4. EFFORT: high, medium, or low

Consider strategic alignment and urgency. Response format:

{
  "priority": "must"|"should"|"could"|"wont",
  "businessValue": "high"|"medium"|"low",
  "userImpact": "high"|"medium"|"low", 
  "effort": "high"|"medium"|"low",
  "reasoning": {
    "priority": "explanation",
    "businessValue": "explanation",
    "userImpact": "explanation",
    "effort": "explanation"
  }
}`,

    'ICE': `
You are a product management expert. Calculate ICE scores for this feature:

${contextInfo}
Feature Details:
- Title: ${title}
- Description: ${description}

Please provide ICE analysis (1-5 scale):

1. IMPACT (1-5): How much impact will this have?
2. CONFIDENCE (1-5): How confident are you about success?
3. EASE (1-5): How easy is this to implement? (5=easiest)

Response format:

{
  "impact": number,
  "confidence": number,
  "ease": number,
  "reasoning": {
    "impact": "explanation",
    "confidence": "explanation", 
    "ease": "explanation"
  }
}`,

    'Value vs Effort': `
You are a product management expert. Analyze this feature using Value vs Effort matrix:

${contextInfo}
Feature Details:
- Title: ${title}
- Description: ${description}

Please provide Value vs Effort analysis (1-100 scale):

1. VALUE (1-100): What is the business value?
2. EFFORT (1-100): What is the implementation effort?

Response format:

{
  "value": number,
  "effort": number,
  "reasoning": {
    "value": "explanation",
    "effort": "explanation"
  }
}`,

    'Custom': `
You are a product management expert. Analyze this feature using custom scoring:

${contextInfo}
Feature Details:
- Title: ${title}
- Description: ${description}

Please provide custom analysis:

1. VALUE SCORE (1-100): Overall value
2. EFFORT SCORE (1-100): Implementation effort
3. STRATEGIC ALIGNMENT: low, medium, or high

Response format:

{
  "value": number,
  "effort": number,
  "strategic": "low"|"medium"|"high",
  "reasoning": {
    "value": "explanation",
    "effort": "explanation",
    "strategic": "explanation"
  }
}`
  };

  return modelPrompts[model] || modelPrompts['RICE'];
};

const parseAIResponse = (text: string, model: string): AIScoreResponse => {
  try {
    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    // Build response based on model
    const response: AIScoreResponse = {
      scores: {},
      reasoning: parsed.reasoning || {},
      confidence: 0.8, // Default confidence
      model_specific: {}
    };

    switch (model) {
      case 'RICE':
        // Impact should now be numeric directly from AI
        response.model_specific.RICE = {
          reach: parsed.reach,
          impact: parsed.impact,
          confidence: parsed.confidence,
          effort: parsed.effort
        };
        response.scores = {
          reach: parsed.reach,
          impact: parsed.impact,
          confidence: parsed.confidence,
          effort: parsed.effort
        };
        break;

      case 'MoSCoW':
        response.model_specific.MoSCoW = {
          priority: parsed.priority,
          businessValue: parsed.businessValue,
          userImpact: parsed.userImpact,
          effort: parsed.effort
        };
        response.scores = {
          priority: parsed.priority,
          businessValue: parsed.businessValue,
          userImpact: parsed.userImpact,
          effort: parsed.effort
        };
        break;

      case 'ICE':
        response.model_specific.ICE = {
          impact: parsed.impact,
          confidence: parsed.confidence,
          ease: parsed.ease
        };
        response.scores = {
          impact: parsed.impact,
          confidence: parsed.confidence,
          ease: parsed.ease
        };
        break;

      case 'Value vs Effort':
        response.model_specific['Value vs Effort'] = {
          value: parsed.value,
          effort: parsed.effort
        };
        response.scores = {
          value: parsed.value,
          effort: parsed.effort
        };
        break;

      case 'Custom':
        response.model_specific.Custom = {
          value: parsed.value,
          effort: parsed.effort,
          strategic: parsed.strategic
        };
        response.scores = {
          value: parsed.value,
          effort: parsed.effort,
          strategic: parsed.strategic
        };
        break;
    }

    return response;
  } catch (error) {
    console.error('Error parsing AI response:', error);
    throw new Error('Failed to parse AI response');
  }
};

// Helper function to apply AI scores to form data
export const applyAIScoresToFormData = (aiResponse: AIScoreResponse, model: string) => {
  const formData: any = {};

  switch (model) {
    case 'RICE':
      if (aiResponse.model_specific.RICE) {
        formData.reach = aiResponse.model_specific.RICE.reach.toString();
        // Convert numeric impact back to string for form select
        const reverseImpactMap: { [key: number]: string } = { 1: 'low', 2: 'medium', 3: 'high' };
        formData.impact = reverseImpactMap[aiResponse.model_specific.RICE.impact] || 'medium';
        formData.confidence = aiResponse.model_specific.RICE.confidence.toString();
        formData.effort = aiResponse.model_specific.RICE.effort.toString();
      }
      break;

    case 'MoSCoW':
      if (aiResponse.model_specific.MoSCoW) {
        formData.priority = aiResponse.model_specific.MoSCoW.priority;
        formData.businessValue = aiResponse.model_specific.MoSCoW.businessValue;
        formData.userImpact = aiResponse.model_specific.MoSCoW.userImpact;
        formData.effort = aiResponse.model_specific.MoSCoW.effort;
      }
      break;

    case 'ICE':
      if (aiResponse.model_specific.ICE) {
        formData.impact = aiResponse.model_specific.ICE.impact.toString();
        formData.confidence = aiResponse.model_specific.ICE.confidence.toString();
        formData.ease = aiResponse.model_specific.ICE.ease.toString();
      }
      break;

    case 'Value vs Effort':
      if (aiResponse.model_specific['Value vs Effort']) {
        formData.value = aiResponse.model_specific['Value vs Effort'].value.toString();
        formData.effort = aiResponse.model_specific['Value vs Effort'].effort.toString();
      }
      break;

    case 'Custom':
      if (aiResponse.model_specific.Custom) {
        formData.value = aiResponse.model_specific.Custom.value.toString();
        formData.effort = aiResponse.model_specific.Custom.effort.toString();
        formData.strategic = aiResponse.model_specific.Custom.strategic;
      }
      break;
  }

  return formData;
};
