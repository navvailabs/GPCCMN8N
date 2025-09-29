import React, { useState } from 'react';
import { Plus, X, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';

interface ChronicCondition {
  id: string;
  value: string;
}

interface WebhookResponse {
  data?: string;
  error?: string;
  timestamp: string;
}

const App: React.FC = () => {
  const [chronicConditions, setChronicConditions] = useState<ChronicCondition[]>([
    { id: '1', value: '' }
  ]);
  const [treatmentGoals, setTreatmentGoals] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [webhookResponse, setWebhookResponse] = useState<WebhookResponse | null>(null);

  const commonConditions = [
    'Hypertension',
    'Type 2 Diabetes Mellitus',
    'Chronic Lower Back Pain',
    'Chronic Obstructive Pulmonary Disease (COPD)',
    'Osteoarthritis of the knee',
    'Depression',
    'Chronic Heart Failure',
    'Atrial Fibrillation'
  ];

  const exampleGoals = [
    'Maintain HbA1c <7% within 3 months',
    'Prevent hypoglycaemia',
    'Reduce cardiovascular risk',
    'Achieve 5-10% weight loss over 6 months'
  ];

  const addConditionFromExample = (condition: string) => {
    const emptyCondition = chronicConditions.find(c => c.value === '');
    if (emptyCondition) {
      setChronicConditions(prev => 
        prev.map(c => c.id === emptyCondition.id ? { ...c, value: condition } : c)
      );
    } else {
      const newCondition: ChronicCondition = {
        id: Date.now().toString(),
        value: condition
      };
      setChronicConditions(prev => [...prev, newCondition]);
    }
  };

  const addGoalFromExample = (goal: string) => {
    const currentGoals = treatmentGoals.trim();
    if (currentGoals === '') {
      setTreatmentGoals(goal);
    } else {
      setTreatmentGoals(currentGoals + '\n• ' + goal);
    }
  };

  const addAnotherCondition = () => {
    const newCondition: ChronicCondition = {
      id: Date.now().toString(),
      value: ''
    };
    setChronicConditions(prev => [...prev, newCondition]);
  };

  const removeCondition = (id: string) => {
    if (chronicConditions.length > 1) {
      setChronicConditions(prev => prev.filter(c => c.id !== id));
    }
  };

  const updateCondition = (id: string, value: string) => {
    setChronicConditions(prev => 
      prev.map(c => c.id === id ? { ...c, value } : c)
    );
  };

  const cleanMarkdownOutput = (rawOutput: string): string => {
    return rawOutput.replace(/\\n/g, '\n');
  };

  const generateCarePlan = async () => {
    setIsGenerating(true);
    setWebhookResponse(null);
    
    try {
      const validConditions = chronicConditions
        .filter(c => c.value.trim() !== '')
        .map(c => c.value.trim());

      const payload = {
        chronicConditions: validConditions,
        treatmentGoals: treatmentGoals.trim(),
        timestamp: new Date().toISOString(),
        source: 'GPCCM Generator'
      };

      console.log('🚀 Sending payload to webhook:', payload);

      const response = await axios.post(
        'https://gpmedics.app.n8n.cloud/webhook/fdb8e391-ed6d-4337-8245-aa3cf3a1dcb6',
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
          },
          timeout: 30000
        }
      );

      console.log('✅ Full webhook response received:', response);
      console.log('📊 Response data:', response.data);
      
      let cleanedOutput = '';

      if (response.data && typeof response.data === 'object' && response.data.output) {
        cleanedOutput = cleanMarkdownOutput(response.data.output);
        console.log('📝 Extracted output field:', response.data.output);
      } else if (typeof response.data === 'string') {
        cleanedOutput = cleanMarkdownOutput(response.data);
        console.log('📝 Using string response directly:', response.data);
      } else {
        cleanedOutput = 'No output received from the system.';
        console.log('❌ No valid output found in response');
      }
      
      setWebhookResponse({
        data: cleanedOutput,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      console.error('❌ Error sending data to webhook:', error);
      
      let errorMessage = 'An unexpected error occurred.';
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          errorMessage = 'Request timed out. Please try again.';
        } else if (error.response) {
          errorMessage = `Server error: ${error.response.status}. ${error.response.data?.message || 'Please try again.'}`;
        } else if (error.request) {
          errorMessage = 'Network error. Please check your connection and try again.';
        }
      }

      setWebhookResponse({
        error: errorMessage,
        timestamp: new Date().toISOString()
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const hasValidConditions = chronicConditions.some(c => c.value.trim() !== '');

  const parseTableRow = (line: string) => {
    const cells = line.split('|').filter(cell => cell.trim() !== '');
    return cells.map(cell => cell.trim());
  };

  const isTableSeparatorLine = (line: string) => {
    const trimmed = line.trim();
    return /^[\s\|\-:=]+$/.test(trimmed) && (trimmed.includes('-') || trimmed.includes('='));
  };

  const renderMarkdownContent = (content: string) => {
    const lines = content.split('\n');
    const elements: JSX.Element[] = [];
    let currentTable: string[][] = [];
    let isInTable = false;
    let tableHeaders: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();

      if (isTableSeparatorLine(trimmedLine)) {
        continue;
      }

      if (trimmedLine.includes('|') && trimmedLine.length > 3) {
        const cells = parseTableRow(trimmedLine);
        
        if (!isInTable) {
          isInTable = true;
          tableHeaders = cells;
          currentTable = [];
        } else {
          currentTable.push(cells);
        }
      } else {
        if (isInTable && currentTable.length > 0) {
          elements.push(
            <motion.div 
              key={`table-${elements.length}`} 
              className="my-5"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: elements.length * 0.1 }}
            >
              <div className="max-w-[680px] mx-auto overflow-x-auto">
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-gradient-to-r from-blue-50 to-indigo-50">
                        {tableHeaders.map((header, index) => (
                          <th key={index} className="px-3 py-3 text-left font-semibold text-gray-800 text-xs leading-tight border-b border-gray-100">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {currentTable.map((row, rowIndex) => (
                        <tr key={rowIndex} className={`${rowIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} hover:bg-blue-50/50 transition-colors duration-200`}>
                          {row.map((cell, cellIndex) => (
                            <td key={cellIndex} className="px-3 py-3 text-gray-700 align-top text-xs border-b border-gray-50">
                              <div className="whitespace-pre-wrap leading-tight">
                                {cell.split('\n').map((cellLine, lineIndex) => (
                                  <div key={lineIndex} className={lineIndex > 0 ? 'mt-0.5' : ''}>
                                    {cellLine.trim().startsWith('-') || cellLine.trim().startsWith('•') ? (
                                      <div className="flex items-start gap-1">
                                        <span className="text-blue-500 mt-0.5 text-xs">•</span>
                                        <span className="text-xs leading-tight">{cellLine.replace(/^[-•]\s*/, '')}</span>
                                      </div>
                                    ) : (
                                      <span className="text-xs leading-tight">{cellLine}</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          );
          isInTable = false;
          currentTable = [];
          tableHeaders = [];
        }

        if (trimmedLine.startsWith('# ')) {
          elements.push(
            <motion.h1 
              key={elements.length} 
              className="text-2xl font-bold text-gray-900 mt-6 mb-4 text-center bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: elements.length * 0.1 }}
            >
              {trimmedLine.substring(2)}
            </motion.h1>
          );
        } else if (trimmedLine.startsWith('## ')) {
          elements.push(
            <motion.h2 
              key={elements.length} 
              className="text-lg font-semibold text-gray-900 mt-5 mb-3"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: elements.length * 0.1 }}
            >
              {trimmedLine.substring(3)}
            </motion.h2>
          );
        } else if (trimmedLine.startsWith('### ')) {
          elements.push(
            <motion.h3 
              key={elements.length} 
              className="text-base font-medium text-gray-900 mt-3 mb-2"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: elements.length * 0.1 }}
            >
              {trimmedLine.substring(4)}
            </motion.h3>
          );
        } else if (trimmedLine.startsWith('📋') || trimmedLine.includes('Table')) {
          elements.push(
            <motion.div 
              key={elements.length} 
              className="flex items-center gap-2 text-base font-medium text-blue-600 mt-4 mb-3"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, delay: elements.length * 0.1 }}
            >
              <FileText size={18} />
              {trimmedLine.replace('📋', '').trim()}
            </motion.div>
          );
        } else if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('* ')) {
          elements.push(
            <motion.div 
              key={elements.length} 
              className="ml-4 text-gray-700 mb-1 flex items-start gap-2 text-sm"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: elements.length * 0.05 }}
            >
              <span className="text-blue-500 mt-1">•</span>
              <span>{trimmedLine.substring(2)}</span>
            </motion.div>
          );
        } else if (trimmedLine === '') {
          elements.push(<div key={elements.length} className="h-2"></div>);
        } else if (trimmedLine.length > 0) {
          elements.push(
            <motion.div 
              key={elements.length} 
              className="text-gray-700 leading-relaxed mb-2 text-center text-gray-500 text-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: elements.length * 0.1 }}
            >
              {trimmedLine}
            </motion.div>
          );
        }
      }
    }

    // Handle remaining table
    if (isInTable && currentTable.length > 0) {
      elements.push(
        <motion.div 
          key={`table-${elements.length}`} 
          className="my-5"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: elements.length * 0.1 }}
        >
          <div className="max-w-[680px] mx-auto overflow-x-auto">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-blue-50 to-indigo-50">
                    {tableHeaders.map((header, index) => (
                      <th key={index} className="px-3 py-3 text-left font-semibold text-gray-800 text-xs leading-tight border-b border-gray-100">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {currentTable.map((row, rowIndex) => (
                    <tr key={rowIndex} className={`${rowIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} hover:bg-blue-50/50 transition-colors duration-200`}>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="px-3 py-3 text-gray-700 align-top text-xs border-b border-gray-50">
                          <div className="whitespace-pre-wrap leading-tight">
                            {cell.split('\n').map((cellLine, lineIndex) => (
                              <div key={lineIndex} className={lineIndex > 0 ? 'mt-0.5' : ''}>
                                {cellLine.trim().startsWith('-') || cellLine.trim().startsWith('•') ? (
                                  <div className="flex items-start gap-1">
                                    <span className="text-blue-500 mt-0.5 text-xs">•</span>
                                    <span className="text-xs leading-tight">{cellLine.replace(/^[-•]\s*/, '')}</span>
                                  </div>
                                ) : (
                                  <span className="text-xs leading-tight">{cellLine}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      );
    }

    return <div className="space-y-1">{elements}</div>;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/50 to-indigo-50/30 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div 
          className="text-center mb-12"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-4">
            GPCCM Generator
          </h1>
          <p className="text-gray-600 text-lg">Generate comprehensive care plans for chronic conditions</p>
        </motion.div>

        {/* Main Form */}
        <motion.div 
          className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/50 p-8 space-y-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          {/* Chronic Conditions Section */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Chronic Conditions <span className="text-red-500">*</span>
            </h2>

            {/* Common Examples */}
            <div className="mb-6">
              <p className="text-gray-600 mb-3">Click to add common examples:</p>
              <div className="flex flex-wrap gap-2">
                {commonConditions.map((condition, index) => (
                  <motion.button
                    key={condition}
                    onClick={() => addConditionFromExample(condition)}
                    className="px-4 py-2 bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100 text-gray-700 text-sm rounded-xl border border-blue-100 transition-all duration-200 hover:shadow-md hover:scale-105"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 * index }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    {condition}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Condition Inputs */}
            <div className="space-y-3">
              <AnimatePresence>
                {chronicConditions.map((condition, index) => (
                  <motion.div 
                    key={condition.id} 
                    className="flex gap-3"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.3 }}
                  >
                    <input
                      type="text"
                      value={condition.value}
                      onChange={(e) => updateCondition(condition.id, e.target.value)}
                      placeholder={`Chronic condition ${index + 1} (e.g., Hypertension)`}
                      className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-gray-700 bg-white/80 backdrop-blur-sm transition-all duration-200 hover:bg-white focus:bg-white"
                    />
                    {chronicConditions.length > 1 && (
                      <motion.button
                        onClick={() => removeCondition(condition.id)}
                        className="p-3 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all duration-200"
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                      >
                        <X size={20} />
                      </motion.button>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Add Another Condition Button */}
            <motion.button
              onClick={addAnotherCondition}
              className="mt-4 flex items-center gap-2 px-4 py-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-xl transition-all duration-200"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Plus size={20} />
              Add Another Condition
            </motion.button>
          </motion.div>

          {/* Treatment Goals Section */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Treatment Goals & Patient Objectives
            </h2>

            {/* Treatment Goals Textarea */}
            <textarea
              value={treatmentGoals}
              onChange={(e) => setTreatmentGoals(e.target.value)}
              placeholder="Describe specific treatment objectives, desired health outcomes, and patient-centered goals..."
              rows={6}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-gray-700 resize-vertical bg-white/80 backdrop-blur-sm transition-all duration-200 hover:bg-white focus:bg-white"
            />

            {/* Example Goals */}
            <div className="mt-6">
              <p className="text-gray-600 mb-3">Click to add example goals:</p>
              <div className="flex flex-wrap gap-2">
                {exampleGoals.map((goal, index) => (
                  <motion.button
                    key={goal}
                    onClick={() => addGoalFromExample(goal)}
                    className="px-4 py-2 bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100 text-gray-700 text-sm rounded-xl border border-green-100 transition-all duration-200 hover:shadow-md"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.1 * index }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    {goal}
                  </motion.button>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>

        {/* Generate Button */}
        <motion.div 
          className="mt-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
        >
          <motion.button
            onClick={generateCarePlan}
            disabled={!hasValidConditions || isGenerating}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white font-semibold py-4 px-6 rounded-xl transition-all duration-300 text-lg shadow-lg hover:shadow-xl"
            whileHover={{ scale: hasValidConditions && !isGenerating ? 1.02 : 1 }}
            whileTap={{ scale: hasValidConditions && !isGenerating ? 0.98 : 1 }}
          >
            {isGenerating ? (
              <span className="flex items-center justify-center gap-2">
                <motion.div 
                  className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                />
                Generating Care Plan...
              </span>
            ) : (
              'Generate Care Plan'
            )}
          </motion.button>
        </motion.div>

        {/* Output Section */}
        <AnimatePresence>
          {webhookResponse && (
            <motion.div 
              className="mt-8"
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.5 }}
            >
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/50 overflow-hidden">
                {/* Error Display */}
                {webhookResponse.error ? (
                  <div className="px-6 py-4 border-b border-red-100 bg-gradient-to-r from-red-50 to-pink-50">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="text-red-500" size={20} />
                      <span className="font-medium text-gray-900">Error Response</span>
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      Response received at: {new Date(webhookResponse.timestamp).toLocaleString()}
                    </div>
                  </div>
                ) : null}

                {/* Main Content */}
                {webhookResponse.error ? (
                  <div className="p-6">
                    <div className="text-red-600 font-medium">
                      Error: {webhookResponse.error}
                    </div>
                  </div>
                ) : (
                  <div className="p-8">
                    <div className="max-h-[80vh] overflow-y-auto">
                      {renderMarkdownContent(webhookResponse.data || '')}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer */}
        <motion.div 
          className="mt-12 text-center text-gray-500 text-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.8 }}
        >
          <p>© 2025 GPCCM Generator. Professional healthcare care plan generation tool.</p>
        </motion.div>
      </div>
    </div>
  );
};

export default App;
