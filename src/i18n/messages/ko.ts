import type { Messages } from '@/i18n/dictionary';

/**
 * canonical 사전. 기존 placeholder 컴포넌트가 쓰던 문자열을 바이트 단위로 그대로
 * 옮겼다 — 기존 Vitest/Playwright assertion(`/공개 웹 홈/`, `'홈'`, `'페이지를 찾을
 * 수 없어요'` 등)이 이 값에 의존하므로 임의로 다듬지 않는다.
 */
export const ko: Messages = {
  journalLifecycle: {
    remove: '기록 삭제',
    confirm: '이 기록 삭제 확인',
    retained:
      '일반 목록과 분석에서 숨깁니다. 복원을 위해 보관하며 물리적 파기가 아닙니다. 보관기간은 아직 정해지지 않았습니다.',
    deletedList: '삭제한 기록',
    restore: '직접 복원',
    empty: '삭제한 기록이 없어요.',
    more: '최근 삭제 100건만 표시해요. 추가 기록은 이 화면에서 아직 지원하지 않아요.',
  },
  journalEdit: {
    edit: '기록 수정',
    save: '수정 저장',
    cancel: '취소',
    reload: '최신 기록 다시 읽기',
    conflict:
      '다른 기기에서 기록이 변경되어 저장하지 않았어요. 최신 기록을 다시 읽은 뒤 수정해 주세요.',
    failed: '저장 결과를 확인하지 못했어요. 다시 시도하기 전에 기록을 다시 읽어 주세요.',
    lifecycleFailed:
      '삭제·복구 결과를 확인하지 못했어요. ‘최신 기록 다시 읽기’로 현재 상태를 확인해 주세요.',
    notice: '수정한 내용은 새 검토가 필요해요. 기존 문맥과 복기 기록은 변경하지 않아요.',
  },
  common: {
    appName: 'AI 투자 체크리스트',
    loading: '불러오는 중이에요',
    leaveGuard: {
      title: '작성 중인 내용이 사라져요',
      description: '지금 나가면 입력한 내용을 다시 볼 수 없어요.',
      stay: '계속 작성',
      leave: '나가기',
      saving: {
        title: '저장 중이에요',
        description: '저장이 끝나면 이동할 수 있어요. 실패하면 이 화면에서 다시 저장할 수 있어요.',
        stay: '확인',
      },
    },
  },
  theme: {
    trigger: '화면 모드',
    title: '화면 모드',
    description: '이 기기의 이 브라우저에만 저장돼요. 계정이나 다른 기기에는 적용되지 않아요.',
    close: '닫기',
    system: '시스템 설정 따름',
    light: '라이트',
    dark: '다크',
    systemHint: '기기의 라이트/다크 설정이 바뀌면 함께 바뀌어요.',
    current: '현재: {{mode}}',
    notPersisted: '이 브라우저가 저장을 허용하지 않아 지금 화면에만 적용돼요.',
  },
  nav: {
    review: '검토',
    journal: '저널',
    ariaLabel: '주요 화면 이동',
    signIn: '로그인',
    skipToContent: '본문으로 건너뛰기',
  },
  auth: {
    entry: {
      eyebrow: '인증',
      heading: '계속하려면 로그인해 주세요',
      investmentHeading: '판단 기록을 작성하려면 로그인해 주세요',
      studyHeading: '학습 노트를 작성하려면 로그인해 주세요',
      description: '처음 이용하는 경우 계정이 함께 만들어져요.',
      resumeDescription: '선택한 기록 화면으로 이어져요.',
      providerAction: 'OAuth로 계속하기',
      providerNeutralNotice: '사용할 인증 제공자는 아직 정해지지 않았어요.',
      cancel: '검토 결과로 돌아가기',
      cancelEntry: '기록 유형 선택으로 돌아가기',
      cancelReviewStart: '검토 시작으로 돌아가기',
      loading: '로그인 정보를 확인하고 있어요',
      failure: '로그인하지 못했어요',
      failureDescription: '잠시 후 다시 시도하거나 검토 결과로 돌아갈 수 있어요.',
      directFailureDescription: '잠시 후 다시 시도하거나 이전 화면으로 돌아갈 수 있어요.',
      retry: '다시 시도',
      noIntent: '계속할 화면을 선택하면 원래 작업으로 돌아갈 수 있어요.',
      resumeNotice: '검토 결과를 이어서 작성할 수 있어요.',
      redirecting: '로그인 화면으로 이동하고 있어요.',
      unavailable: '인증 연결을 기다리고 있어요.',
      unavailableDescription: '현재 인증 연결이 준비되지 않아 다음 화면으로 이동하지 않아요.',
      referenceNotice:
        '비운영 참조 로그인입니다. 선택된 합성 계정만 사용하세요. 신규 가입이나 운영 로그인이 아니며, 비밀번호 입력은 제출 즉시 지웁니다.',
      referenceUserId: '합성 계정 사용자 ID',
      referencePassword: '비밀번호',
      referenceAction: '비운영 참조 로그인으로 계속하기',
      referenceSession: '비운영 Finance 참조 세션',
      referenceLogout: '이 탭에서 로그아웃',
      signupHeading: 'DEV 계정 만들기',
      signupNotice:
        '공개 DEV 검증용 합성 계정 생성입니다. 초대 없이 이메일과 비밀번호만 사용하며, 운영 가입이 아닙니다. 가입 후 위에서 로그인해 주세요.',
      signupEmail: '이메일',
      signupPassword: '비밀번호 (10~72바이트, 영문과 숫자 포함)',
      signupAction: '계정 만들기',
      signupDone: '가입 요청을 처리했어요. 위 입력란에서 로그인해 주세요.',
      signupExists: '이미 가입된 이메일이에요.',
      signupInvalid: '이메일과 비밀번호 형식을 확인해 주세요.',
      signupUnavailable: '지금은 계정을 만들 수 없어요. 잠시 후 다시 시도해 주세요.',
    },
  },
  public: {
    home: {
      title: '더 차분한 투자 판단을 위한 기록',
      description: '질문을 검토하고, 판단을 기록하고, 나중에 다시 살펴보세요.',
      action: '앱 시작하기',
      note: '투자 결정을 대신하지 않아요.',
      example: {
        heading: '예시 · 이렇게 기록할 수 있어요',
        question: '질문: 이 기업을 더 알아볼까?',
        check: '확인: 실적과 위험 요인을 살펴보기',
        judgment: '판단 기록: 추가 확인이 필요함',
      },
    },
    features: { title: '기능 소개' },
    learn: { title: '학습' },
    notFound: {
      heading: '공개 페이지를 찾을 수 없어요',
      description: '주소를 다시 확인해주세요.',
      backHome: '홈으로',
    },
    localeSwitcher: { ariaLabel: '언어 선택' },
  },
  recordTags: {
    entryType: { investment: '판단 기록', study: '학습 노트' },
    action: { interest: '관심', watching: '관망', buy: '매수', sell: '매도' },
    emotion: { FOMO: 'FOMO', 불안: '불안', 확신: '확신', 관망: '관망', 혼란: '혼란' },
  },
  app: {
    home: {
      title: 'Home',
      hero: {
        eyebrow: '검토',
        heading: '어떤 판단을 검토할까요?',
        description:
          '예시를 통해 투자 판단 전에 확인할 항목과 근거를 어떤 순서로 살펴보는지 알아보세요.',
        action: '검토 시작',
        ariaLabel: '검토 시작',
      },
      question: {
        label: '내가 한 질문',
        exampleNotice: '현재 검토 결과는 입력한 질문에 대한 실제 분석이 아닌 화면 흐름 예시입니다.',
        placeholder: '예) 보유 중인 반도체 ETF를 지금 추가 매수해도 될까?',
        helper: '입력한 질문은 예시 결과 상단에 표시돼요.',
        submit: '예시 검토 시작',
        required: '검토할 내용을 입력해 주세요.',
      },
      examples: {
        heading: '이런 질문으로 시작해 보세요',
        items: {
          etf: '보유 중인 반도체 ETF를 지금 추가 매수해도 될까?',
          earnings: '이번 분기 실적 전망에서 먼저 확인할 것은 무엇일까?',
          loss: '손실 중인 종목을 계속 보유할 때 어떤 근거를 확인해야 할까?',
        },
      },
      policyNotice:
        '검토는 매수·매도 추천이나 수익률 예측을 제공하지 않습니다. 확인하지 못한 내용은 모르는 것으로 남깁니다.',
      recentRecords: {
        heading: '최근 기록',
        sampleNotice: '아래 기록은 내 기록이 아닌 예시예요.',
        viewAll: '전체 기록 보기',
      },
      empty: {
        title: '아직 기록이 없어요',
        description: '질문에서 확인할 항목을 살펴보고 첫 기록을 준비해보세요.',
        action: '검토 시작',
      },
    },
    ask: {
      title: 'Ask 결과',
      titleWithQuery: 'Ask 결과 — {{query}}',
      header: {
        title: '검토',
        backLabel: '검토 시작으로 돌아가기',
      },
      empty: {
        title: '이 예시 검토를 다시 열 수 없어요',
        description: '예시 검토는 새로고침 후 복원되지 않아요.',
        cta: '예시 검토 다시 시작',
      },
      questionLabel: '내 질문',
      perspectives: {
        heading: '예시 체크 관점',
        items: {
          businessContext: '사업 맥락',
          industryTrends: '산업 흐름',
          earningsAssumptions: '실적 전제',
          pricedInExpectations: '가격 반영 수준',
          currencyAndRates: '환율·금리',
          biasAndCounterEvidence: '판단 편향과 반대 근거',
        },
      },
      checklist: {
        heading: '확인할 항목',
        count: '6개',
        items: {
          businessContext: {
            title: '사업 맥락',
            description: '수익 구조와 핵심 사업 전제가 무엇인지 확인하세요.',
          },
          industryTrends: {
            title: '산업 흐름',
            description: '산업의 수요와 공급 흐름이 어떤지 확인하세요.',
          },
          earningsAssumptions: {
            title: '실적 전제',
            description: '기대하는 실적에 어떤 가정이 포함됐는지 확인하세요.',
          },
          pricedInExpectations: {
            title: '가격 반영 수준',
            description: '현재 가격에 기대가 얼마나 반영되었는지 확인하세요.',
          },
          currencyAndRates: {
            title: '환율·금리',
            description: '환율과 금리 변화가 전제에 미치는 영향을 확인하세요.',
          },
          biasAndCounterEvidence: {
            title: '판단 편향과 반대 근거',
            description: '내 판단의 편향과 반대 근거가 무엇인지 함께 확인하세요.',
          },
        },
      },
      fixtureNotice:
        '이 화면은 기능 확인용 예시이며, 실제 질문 분석이나 투자 자문 결과가 아닙니다.',
      loading: {
        eyebrow: '검토 중',
        title: '검토 결과를 정리하고 있어요',
        description: '질문을 유지한 채 확인 항목과 근거를 나눠 정리해요.',
        steps: {
          question: '질문을 확인 항목으로 정리',
          evidence: '확인 가능한 근거 찾기',
          unknown: '모르는 것 표시',
        },
        provenance:
          '확인 가능한 근거만 사실로 제시해요. 확인하지 못한 것은 ‘모르는 것’으로 남겨 둬요.',
      },
      error: {
        title: '검토를 완성하지 못했어요',
        description:
          '일부 근거를 확인하지 못한 것과는 달라요 — 검토 자체가 처리되지 못했어요. 입력한 질문은 그대로 남아 있어요.',
        retry: '다시 시도',
        edit: '질문 수정',
      },
      structured: {
        resultTitle: '예시 검토 결과',
        fixtureLabel: '예시 데이터',
        questionLabel: '내가 한 질문',
        checklist: {
          heading: '확인할 항목',
          helper: '직접 확인한 상태를 표시할 수 있어요.',
          progress: '{{checked}}/{{total}} 확인',
        },
        fact: {
          heading: '사실 표시 예시',
          helper: '각 사실에는 출처와 기준일을 함께 표시해요.',
          sourceLabel: '출처',
          asOfLabel: '기준일',
        },
        inference: {
          heading: '해석',
          helper: '사실이 아닌 추론이에요.',
          basisLabel: '근거로 삼은 사실',
        },
        unknown: {
          heading: '아직 모르는 것',
          helper: '확인 불가 · 정보 부족 · 최신성 부족을 분리해요.',
        },
        generatedAt: '예시 생성 {{timestamp}}',
        reviewedAt: '예시 검토 {{timestamp}}',
        timestampsHeading: '생성 및 검토 시각',
        provenance:
          '이 결과는 화면 흐름 확인을 위한 예시 데이터입니다. 실제 질문 분석이나 투자 자문 결과가 아닙니다.',
        partialTitle: '근거를 일부만 확인했어요',
        partialDescription:
          '확인되지 않은 내용은 사실로 승격하지 않았어요. 필요한 경우 추론을 생략하고 모르는 것으로 남겼어요.',
        partialNarrow: '부분 결과는 오류가 아니라 정상적인 불완전 결과예요.',
      },
      recordQuestions: {
        heading: '기록 작성 때 참고할 질문',
        items: {
          businessAssumption: '내가 중요하게 본 사업 전제는 무엇인가?',
          evidenceToCheck: '산업과 실적 기대 중 확인이 더 필요한 것은 무엇인가?',
          counterEvidence: '내 판단을 바꿀 수 있는 반대 근거는 무엇인가?',
        },
      },
      handoff: {
        heading: '기록으로 이어가기',
        description: '검토를 참고해 내 기록을 직접 작성해요. 자동으로 저장되지 않아요.',
        investment: {
          title: '판단 기록 남기기',
          description:
            '내 판단과 이유를 직접 적어요. 검토 질문과 확인 상태는 작성 화면에서 참고로만 보여요. 아직 기록에 저장되지 않아요.',
        },
        study: {
          title: '학습 노트로 남기기',
          description:
            '해석과 아직 모르는 것이 초안으로 채워져요. 저장 전에 고치거나 지울 수 있어요.',
        },
      },
      navigation: {
        studyNote: '학습 노트',
        investmentRecord: '판단 기록',
        askAgain: '추가 질문',
      },
    },
    journalList: {
      signInRequired: {
        title: '내 기록을 보려면 로그인해 주세요',
        description: '로그인이 완료되면 저널 목록으로 돌아와요.',
        action: '로그인하고 내 기록 보기',
      },
      backToReview: '검토로 돌아가기',
      newRecord: '새 기록',
      emptyPage: '이 페이지에 표시할 기록이 없어요. 더 불러와 확인해 주세요.',
      filteredPagePending: '불러온 기록에 이 유형이 없어요. 더 불러와 확인해 주세요.',
      filteredPageScope: '불러온 기록에서 찾았어요. 더 불러오면 결과가 추가될 수 있어요.',
      title: '저널',
      loading: {
        title: '저널을 불러오는 중이에요',
        description: '서버에서 기록 목록을 확인하고 있어요.',
      },
      error: {
        title: '저널을 불러오지 못했어요',
        description: '잠시 후 다시 시도해주세요.',
        retry: '다시 시도',
      },
      invalidRequest: {
        title: '저널 요청을 확인해주세요',
        description: '요청 형식이 올바르지 않아 목록을 불러올 수 없어요.',
        retry: '다시 시도',
      },
      invalidResult: {
        title: '저널 응답을 확인할 수 없어요',
        description: '서버 응답 형식이 올바르지 않아 목록을 표시할 수 없어요.',
        retry: '다시 시도',
      },
      filters: {
        groupLabel: '기록 유형 필터',
        all: '전체',
        investment: '판단 기록',
        study: '학습 노트',
      },
      emotionLabel: '감정',
      noEmotion: '감정 태그 없음',
      reasoningLabel: '핵심 판단 이유',
      checkedProgress: '체크 완료 {{checked}}/{{total}}',
      countLabel: '{{count}}개의 기록',
      emptyAll: {
        title: '아직 저장된 기록이 없어요',
        description: '질문을 체크리스트로 바꾸고 첫 기록을 남겨보세요.',
        cta: '첫 기록 남기기',
        hint: '질문 하나가 체크리스트가 되고, 체크리스트가 나만의 기록이 돼요.',
      },
      emptyFilter: {
        title: '해당 유형의 기록이 아직 없어요',
        description: '다른 유형을 선택하거나 전체 기록을 확인해보세요.',
        resetAction: '전체 보기',
      },
      loadMore: '더 불러오기',
      loadingMore: '더 불러오는 중…',
      endOfList: '모든 기록을 확인했어요.',
      loadMoreError: {
        title: '다음 기록을 불러오지 못했어요',
        description: '현재까지 불러온 기록은 그대로 유지돼요.',
        retry: '다시 시도',
      },
      subjects: {
        semiconductorCompanyA: '반도체 기업 A',
        platformCompanyB: '플랫폼 기업 B',
        batteryCompanyC: '배터리 기업 C',
      },
    },
    journalWorkspace: {
      listPaneLabel: '저널 목록',
      detailPaneLabel: '저널 상세',
      detailPrompt: {
        heading: '기록을 선택해 보세요',
        description: '목록에서 기록을 선택하면 이곳에서 판단 이유와 당시 맥락을 확인할 수 있어요.',
      },
    },
    journalNew: {
      cancelDirectEntry: '취소',
      backToJournal: '저널로 돌아가기',
      investment: '판단 기록',
      study: '학습 노트',
      entryChoice: {
        heading: '새 기록',
        authUnavailable: '기록을 남기려면 로그인이 필요하지만 현재 로그인 연결을 준비하고 있어요.',
        authNotice: '기록을 선택하면 로그인 안내로 이동해요.',
        prompt: '무엇을 남길까요?',
        investment: {
          title: '판단 기록',
          description: '어떤 판단을 했고 왜 그렇게 생각했는지 기록해요.',
        },
        study: {
          title: '학습 노트',
          description: '배운 내용과 더 확인할 질문을 정리해요.',
        },
      },
      typeChange: {
        action: '기록 유형 변경',
      },
      handoff: {
        originHeading: '검토에서 이어진 기록',
        originDescription:
          '검토 결과를 참고해 내 기록을 작성해요. 저장 전 자유롭게 수정하거나 지울 수 있어요.',
        questionLabel: '검토한 질문',
        learningDraftNotice:
          '검토 결과에서 가져온 초안이에요. 저장하기 전에 자유롭게 수정하거나 지울 수 있어요.',
        returnToReview: '검토 결과로 돌아가기',
      },
      decisionContext: {
        title: '검토 맥락 (참고용)',
        switchLabel: '검토 맥락 표시',
        enabledDescription: '이 화면에서 검토 맥락을 참고로 보여 드려요. 기록에는 저장되지 않아요.',
        disabledDescription: '검토 맥락을 숨기고 있어요.',
        minimumLabel: '항상 표시 · 저장되지 않음',
        originalQuestionLabel: '그때 내가 한 질문',
        checklistLabel: '확인 항목과 그때의 확인 상태',
        capturedAtLabel: '검토 시점',
        checked: '확인함',
        unchecked: '확인하지 않음',
        optionalLabel: '참고한 확인된 사실 · 저장되지 않음',
        detailsSummary:
          '맥락 자세히 보기 · 확인 항목 {{checklist}}개 · 참고 사실 {{facts}}개 · 저장되지 않음',
        optionalDescription:
          '저장 포함은 아직 지원하지 않아요. 표시된 사실은 기록에 저장되지 않아요.',
        immutableNotice:
          '질문, 체크리스트 버전, 확인 상태와 검토 시점을 당시 상태 그대로 보여 드려요. AI 검토 결과 전체는 보관하지 않아요.',
      },
      form: {
        optional: '선택',
        checkEntries: '입력 확인',
        validUnsaved: '입력 형식을 확인했어요. 아직 저장되지 않았어요.',
        testFlowNotice: '테스트 흐름이며 저장되지 않아요.',
        saveFlowNotice: '기록 저장을 선택하면 기록이 서버에 저장돼요.',
        submitTest: '테스트 제출',
        submitSave: '기록 저장',
        submitting: '테스트 제출 중',
        saving: '저장 중',
        failed: '테스트 제출에 실패했어요. 입력을 확인한 뒤 다시 시도해 주세요.',
        saveFailed: '기록을 저장하지 못했어요. 입력을 확인한 뒤 다시 시도해 주세요.',
        saveUnconfirmed:
          '기록이 저장됐는지 확인하지 못했어요. 같은 제출을 다시 시도해 주세요. 입력한 내용은 그대로 남아 있어요.',
        invalidResult: '저장 응답을 확인할 수 없어요. 같은 제출을 다시 시도해 주세요.',
        invalidRequest: '요청 형식이 올바르지 않아요. 입력을 수정한 뒤 다시 제출해 주세요.',
        idempotencyConflict:
          '제출 키가 다른 요청에 사용됐어요. 별도 기록을 만들려면 새 요청 시작을 선택해 주세요.',
        networkError: '연결에 실패했어요. 같은 제출을 다시 시도하면 안전하게 재요청해요.',
        newSubmissionConfirmTitle: '새 요청을 시작할까요?',
        newSubmissionKeep: '이전 요청 유지',
        newSubmission: '새 요청 시작',
        newSubmissionConfirm:
          '이전 요청이 이미 저장됐을 수 있어요. 새 요청으로 제출하면 같은 내용의 기록이 추가로 생성될 수 있어요. 새 요청을 시작할까요?',
        retry: '다시 시도',
        validationSummary: '입력 내용을 확인해주세요.',
        validation: {
          required: '필수 입력 항목이에요.',
          maxLength: '허용된 글자 수를 초과했어요.',
          invalidChoice: '선택값이 올바르지 않아요.',
          invalidDatetime: '날짜와 시간을 확인해주세요.',
        },
        investment: {
          assetName: {
            label: '대상',
            placeholder: '종목명 또는 티커',
            helper: '어떤 대상에 대한 판단인지 적어주세요.',
          },
          occurredAt: {
            label: '기록 시점',
            helper: '시간대 변환 없이 입력한 현지 시각으로 기록해요.',
            now: '방금 전',
            change: '변경',
          },
          action: {
            label: '어떤 판단을 내렸나요?',
            helper: '추천이 아닌, 내가 내린 판단을 기록용으로 선택해주세요.',
          },
          reasoning: {
            label: '왜 그렇게 판단했나요?',
            placeholder: '이 시점에 이 행동을 한 이유를 적어보세요.',
            helper:
              '확인한 사실, 해석한 내용, 아직 모르는 점을 함께 적으면 나중에 판단을 복기하기 쉬워요.',
            count: '{{count}} / 4000',
          },
          emotion: {
            label: '판단 당시 상태는 어땠나요? (선택)',
            helper: '선택하지 않아도 돼요. 당시 상태를 하나만 선택할 수 있어요.',
            none: '선택 안 함',
          },
        },
        study: {
          title: {
            label: '무엇을 배웠나요?',
            placeholder: '배운 주제나 개념을 적어보세요.',
            helper: '이번에 배운 내용을 한 문장으로 적어보세요.',
          },
          occurredAt: {
            label: '기록 시점',
            helper: '시간대 변환 없이 입력한 현지 시각으로 기록해요.',
            now: '방금 전',
            change: '변경',
          },
          keyContent: {
            label: '핵심 정리',
            placeholder: '이번에 새로 이해한 내용을 적어보세요.',
            helper: '핵심 내용을 내 말로 정리해보세요.',
            count: '{{count}} / 6000',
          },
          openQuestions: {
            label: '더 확인할 것',
            placeholder: '더 확인하고 싶은 질문을 적어보세요.',
            helper:
              '질문은 최대 10개, 각 500자까지 입력할 수 있어요. 같은 질문도 입력 순서대로 남아요.',
            add: '질문 추가',
            remove: '질문 {{index}} 삭제',
            removeShort: '삭제',
            itemLabel: '확인할 질문 {{index}}',
            count: '{{count}} / 10',
          },
        },
      },
      invalidType: {
        heading: '지원하지 않는 기록 유형이에요',
        description: '판단 기록 또는 학습 노트 중에서 선택해주세요.',
        investmentAction: '판단 기록 작성',
        studyAction: '학습 노트 작성',
      },
    },
    journalDetail: {
      title: '일지 상세 — {{id}}',
      headerTitle: '기록 상세',
      backLabel: '기록 목록으로 돌아가기',
      metadata: {
        recordType: '기록 유형',
        recordedAt: '작성일',
        timeZone: '기록 시간대',
        createdAt: '생성 시점',
        updatedAt: '수정 시점',
        subject: '기록 대상',
        pastAction: '당시 행동',
        pastEmotion: '당시 감정',
      },
      investment: {
        reasoningHeading: '판단 이유',
        questionHeading: '당시 질문',
        aiChecklistHeading: '과거 AI 체크리스트',
        recordHeading: '내가 남긴 기록',
        checkedItemsHeading: '체크한 항목',
      },
      study: {
        keyContentHeading: '핵심 정리',
        openQuestionsHeading: '더 확인할 것',
        noOpenQuestions: '추가로 확인할 내용이 없어요.',
        questionHeading: '원래 질문',
        summaryHeading: '정리한 내용',
        nextChecksHeading: '다음에 확인할 항목',
      },
      itemCount: '{{count}}개 항목',
      checkedProgress: '{{checked}} / {{total}}',
      checkedStatus: '확인함',
      uncheckedStatus: '확인하지 않음',
      decisionContext: {
        heading: '당시 검토 맥락',
        snapshotLabel: '검토 당시 상태 · 변경되지 않음',
        originalQuestionLabel: '그때 내가 한 질문',
        checklistLabel: '확인 항목과 그때의 확인 상태',
        versionLabel: '체크리스트 버전',
        capturedAtLabel: '검토 시점',
        checked: '확인함',
        unchecked: '확인하지 않음',
        optionalEvidenceLabel: '참고로 표시한 확인된 사실',
        noOptionalEvidence: '참고로 표시한 사실이 없어요.',
        immutableNotice:
          '이 맥락은 검토 당시 상태를 참고용으로 보여 드려요. 이후 검토 결과나 체크리스트가 바뀌어도 갱신되지 않아요.',
      },
      navigation: {
        review: 'AI와 복기하기',
        list: '기록 목록으로 돌아가기',
      },
      loading: {
        title: '기록 상세를 불러오는 중이에요',
        description: '서버에서 선택한 기록을 확인하고 있어요.',
      },
      error: {
        title: '기록 상세를 불러오지 못했어요',
        description: '잠시 후 다시 시도해주세요.',
        retry: '다시 시도',
      },
      invalidRequest: {
        title: '기록 요청을 확인해주세요',
        description: '기록 식별자가 올바르지 않아 상세를 불러올 수 없어요.',
        retry: '다시 시도',
      },
      invalidResult: {
        title: '기록 응답을 확인할 수 없어요',
        description: '서버 응답 형식이 올바르지 않아 상세를 표시할 수 없어요.',
        retry: '다시 시도',
      },
      notFound: {
        heading: '기록을 찾을 수 없어요',
        description: '요청한 기록이 없거나 더 이상 확인할 수 없어요.',
        listAction: '기록 목록으로 돌아가기',
      },
    },
    journalReview: {
      exampleOnly: '예시 복기예요. 여기서 작성한 내용은 저널에 저장되지 않아요.',
      saveUnavailable: '실제 기록의 복기 저장은 아직 준비 중이에요. 기록 상세로 돌아갈 수 있어요.',
      title: '복기 — {{id}}',
      headerTitle: '기록 복기',
      backLabel: '기록 상세로 돌아가기',
      metadata: {
        recordType: '기록 유형',
        recordedAt: '작성일',
        pastAction: '당시 행동',
        pastEmotion: '당시 감정',
      },
      summary: { heading: '복기 대상 기록' },
      status: { checked: '확인함', unchecked: '확인하지 않음' },
      investment: {
        questionHeading: '당시 질문',
        memoHeading: '당시 메모',
        statusHeading: '당시 확인 상태',
        reflectionHeading: '다시 살펴볼 질문',
        prompts: {
          assumption: '당시 중요하게 본 판단의 전제는 무엇이었나요?',
          uncheckedImpact: '확인하지 않은 항목이 당시 판단에 어떤 영향을 줄 수 있었나요?',
          counterEvidence: '당시 판단을 바꿀 반대 근거를 미리 정했나요?',
          nextChecks: '다음 판단 전에 먼저 확인할 항목은 무엇인가요?',
        },
      },
      study: {
        questionHeading: '원래 학습 질문',
        memoHeading: '당시 정리한 내용',
        statusHeading: '다음 확인 항목의 당시 상태',
        reflectionHeading: '학습을 다시 살펴볼 질문',
        prompts: {
          understanding: '당시 정리한 내용에서 이해한 핵심은 무엇인가요?',
          revisit: '지금 다시 확인하거나 설명을 보완할 부분은 무엇인가요?',
          nextQuestion: '다음에 이어서 확인할 학습 질문은 무엇인가요?',
        },
      },
      retrospective: {
        originalHeading: '원본 저널',
        originalDetails: '당시 기록 자세히 보기',
        editorHeading: '새 복기 기록',
        editorDescription: '원래 판단은 그대로 두고, 지금 시점의 배움을 별도 기록으로 남겨요.',
        timestampLabel: '원본 작성 시각',
        bodyLabel: '지금 다시 보면, 무엇이 달라졌나요?',
        bodyPrompt: '한 문장이면 충분해요. 지금 알게 된 점이나 달라진 시선을 적어보세요.',
        bodyPlaceholder: '예) 실적 발표를 확인하고 보니 당시 우려가 과했는지 알 수 있었다.',
        outcomeHeading: '결과 관찰 (선택)',
        outcomeDescription: '이후 실제로 무엇이 관찰됐는지 판단 품질과 분리해 기록해요.',
        outcomeLabel: '결과 관찰',
        outcomePlaceholder: '예) 30일 뒤 실적 발표는 예상에 부합했다.',
        qualityHeading: '판단 과정',
        qualityDescription: '결과의 좋고 나쁨과 별개로, 당시 판단 과정을 돌아봐요.',
        qualityLabel: '판단 과정에서 배운 점 (선택)',
        qualityPlaceholder: '예) 반대 근거를 먼저 확인했어야 했다.',
        nextCheckLabel: '다음에 확인할 것 (선택)',
        nextCheckPlaceholder: '예) 다음에는 확인 시점을 먼저 정한다.',
        save: '복기 저장',
        saving: '복기 저장 중',
        saveError:
          '복기 저장 결과를 확인하지 못했어요. 다시 시도하기 전에 저장된 복기가 있는지 먼저 확인해 주세요. 작성한 내용은 그대로 남아 있어요.',
        retry: '다시 시도',
        savedHeading: '복기가 저장됐어요',
        savedNotice: '오늘 시점의 별도 복기 기록으로 남았어요.',
        savedAtLabel: '복기 작성 시각',
        separateRecordNotice: '원본 저널의 행동·감정·근거·확인 맥락은 변경되지 않았습니다.',
        immutableNotice: '원본 저널은 참고용으로만 표시되며 수정할 수 없습니다.',
        validationRequired: '복기 내용을 한 가지 이상 입력해 주세요.',
      },
      policyNotice:
        '이 화면은 정답을 판단하는 화면이 아니라, 당시 확인 상태와 판단 근거를 다시 살펴보기 위한 화면입니다.',
      navigation: { detail: '기록 상세로 돌아가기' },
      notFound: {
        heading: '복기할 기록을 찾을 수 없어요',
        description: '요청한 기록이 없거나 더 이상 확인할 수 없어요.',
        listAction: '기록 목록으로 돌아가기',
      },
    },
    onboarding: {
      title: '온보딩',
      productName: 'AI 투자 체크리스트',
      tagline: '질문 → 체크리스트 → 기록 → 복기',
      hero: {
        title: '수익률을 맞히는 AI가 아닙니다',
        description: '투자 전에 스스로 물어야 할 것을 체크리스트로 정리하고 기록하게 돕습니다.',
      },
      notProvided: {
        heading: '제공하지 않는 것',
        items: {
          recommendation: {
            title: '매수·매도 추천',
            description: '무엇을 사고팔지 대신 결정하지 않습니다.',
          },
          priceGuidance: {
            title: '목표가·손절가 제시',
            description: '가격 기준을 제시하거나 계산하지 않습니다.',
          },
          allocation: {
            title: '수량·비중 추천',
            description: '얼마를 담을지 또는 비중을 제안하지 않습니다.',
          },
          predictionOrDelegation: {
            title: '수익률 예측·투자 판단 대행',
            description: '투자 결과를 예측하거나 판단을 대신하지 않습니다.',
          },
        },
      },
      provided: {
        heading: '대신 제공하는 것',
        items: {
          questionContext: {
            title: '질문 맥락 정리',
            description: '질문에서 스스로 확인할 관점을 정리해요.',
          },
          checklist: {
            title: '체크리스트',
            description: '투자 전에 확인할 항목을 체크리스트로 만들어요.',
          },
          decisionRecord: {
            title: '판단 기록',
            description: '그때의 판단과 이유를 기록으로 남겨요.',
          },
          review: {
            title: '사후 복기',
            description: '시간이 지난 뒤 판단을 다시 돌아봐요.',
          },
        },
      },
      cta: '동의하고 시작하기',
      disclaimer:
        '이 앱은 투자를 권유하거나 수익을 보장하지 않습니다. 모든 판단은 본인의 책임입니다.',
    },
    notFound: {
      heading: '페이지를 찾을 수 없어요',
      description: '주소를 다시 확인해주세요.',
      backHome: '홈으로',
    },
  },
};
