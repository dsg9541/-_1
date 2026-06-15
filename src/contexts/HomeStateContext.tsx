import { createContext, useContext, useState, ReactNode } from 'react';

interface HomeState {
  isStarted: boolean;
  questionText: string;
  questionImage: string | null;
  answer: string;
  solutionProcess: string;
  difficulty: number;
  currentQuestionId: string | null;
  isFavorite: boolean;
  isWrong: boolean;
  selectedApi: string;
}

interface HomeStateContextType {
  homeState: HomeState;
  updateHomeState: (updates: Partial<HomeState>) => void;
  resetHomeState: () => void;
}

const defaultHomeState: HomeState = {
  isStarted: false,
  questionText: "",
  questionImage: null,
  answer: "",
  solutionProcess: "",
  difficulty: 0,
  currentQuestionId: null,
  isFavorite: false,
  isWrong: false,
  selectedApi: ""
};

const HomeStateContext = createContext<HomeStateContextType | undefined>(undefined);

export function HomeStateProvider({ children }: { children: ReactNode }) {
  const [homeState, setHomeState] = useState<HomeState>(defaultHomeState);

  const updateHomeState = (updates: Partial<HomeState>) => {
    setHomeState(prev => ({ ...prev, ...updates }));
  };

  const resetHomeState = () => {
    setHomeState(defaultHomeState);
  };

  return (
    <HomeStateContext.Provider value={{ homeState, updateHomeState, resetHomeState }}>
      {children}
    </HomeStateContext.Provider>
  );
}

export function useHomeState() {
  const context = useContext(HomeStateContext);
  if (context === undefined) {
    throw new Error('useHomeState must be used within a HomeStateProvider');
  }
  return context;
}
