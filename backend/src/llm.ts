const LLM_API_URL = 'http://127.0.0.1:1234/v1/chat/completions';

interface LLMResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}

async function callLLM(prompt: string, systemMessage: string = 'You are a creative assistant for a political simulation game.'): Promise<string> {
  try {
    const response = await fetch(LLM_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'local-model', // LM Studio typically ignores this if only one model is loaded
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      throw new Error(`LLM Error: ${response.statusText}`);
    }

    const data = await response.json() as LLMResponse;
    return data.choices[0].message.content.trim();
  } catch (error: any) {
    console.error('LLM Call failed:', error.message);
    throw error;
  }
}

export async function generateCharacterOptions(countryName: string) {
  const prompt = `Generate 3 distinct political leaders/characters for ${countryName}. 
  For each character, provide:
  1. Name
  2. Background (short paragraph)
  3. Philosophy (e.g., Nationalist, Liberal, Hawk, Diplomat)
  4. Starting Personality Scores: A JSON object with three axes ("aggression", "diplomacy", "economy"), each scored from 0 to 100.
  
  Format the output STRICTLY as a JSON array of objects. Example:
  [
    { "name": "John Doe", "background": "Former general.", "philosophy": "Hawk", "scores": {"aggression": 80, "diplomacy": 20, "economy": 50} }
  ]
  Do not include any other text besides the JSON array.`;

  const content = await callLLM(prompt);
  try {
    // Sometimes the LLM wraps JSON in markdown blocks
    const jsonStr = content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    throw new Error('Failed to parse LLM character generation response.');
  }
}

export async function generateProposalResponses(proposalTitle: string, proposalContent: string, characterName: string, philosophy: string, scores: any) {
  const prompt = `You are ${characterName}, a leader with a ${philosophy} philosophy and these personality traits: ${JSON.stringify(scores)} (0-100 scale).
  A proposal has been made:
  Title: ${proposalTitle}
  Content: ${proposalContent}
  
  Suggest 3 distinct short responses or statements you might make to this proposal in a conference.
  Format the output STRICTLY as a JSON array of strings. Example:
  ["I agree with this.", "This is unacceptable.", "We need more time to review."]`;

  const content = await callLLM(prompt);
  try {
    const jsonStr = content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    throw new Error('Failed to parse LLM suggested responses.');
  }
}

export async function rewriteResponseAndScore(customText: string, characterName: string, philosophy: string, currentScores: any) {
  const prompt = `The user is roleplaying as ${characterName} (Philosophy: ${philosophy}).
  They wrote this custom response: "${customText}"
  
  1. Rewrite their response to sound more like their character's political philosophy and tone, but keep the core meaning intact.
  2. Determine how this response changes their personality scores (axes: aggression, diplomacy, economy). Output deltas (e.g., +5, -10, or 0) for each axis.
  
  Format the output STRICTLY as a JSON object:
  {
    "rewritten_text": "The new text",
    "score_deltas": {"aggression": 5, "diplomacy": -2, "economy": 0}
  }`;

  const content = await callLLM(prompt);
  try {
    const jsonStr = content.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    throw new Error('Failed to parse LLM rewrite response.');
  }
}

export async function createScenario(participants: any[]) {
  const participantsStr = participants.map(p => 
    `- ${p.country}: Led by ${p.character_name} (${p.philosophy}). Personality traits: ${p.scores}`
  ).join('\n');

  const prompt = `Create a complex geopolitical scenario for a political simulation.
  
  The currently enrolled participating countries and their leaders are:
  ${participantsStr}
  
  Provide a narrative that includes:
  1. Current state of the world.
  2. Main conflict or challenge.
  3. Short-term objectives for each participating country, tailored to their leader's personality and philosophy.
  
  Format the output as a clear narrative with headings.`;

  return await callLLM(prompt);
}

export async function updateScenario(currentScenario: string, actions: any[], countries: string[]) {
  const actionsStr = actions.map(a => `${a.role_name} did ${a.action_name} ${a.target_name ? `targeting ${a.target_name}` : ''}`).join('\n');
  const prompt = `The current simulation scenario is:
  ${currentScenario}
  
  The following actions have since been taken by players:
  ${actionsStr}
  
  The current participating countries are: ${countries.join(', ')}.
  
  Amend the narrative to reflect the current state of affairs. 
  Describe how the previous actions have impacted the world and update the objectives for each party. 
  Maintain the narrative style.`;

  return await callLLM(prompt);
}
