import type { Locale } from '@/constants/routes';
import { en } from '@/i18n/messages/en';
import { ko } from '@/i18n/messages/ko';

/**
 * 번역 리소스의 유일한 shape. `ko`/`en` 둘 다 이 인터페이스를 명시적으로 만족해야
 * 하므로(`export const ko: Messages`), 한쪽에 키가 빠지거나 타입이 달라지면
 * `tsc -b`가 즉시 컴파일 에러로 잡는다 — 별도 스키마 검증 라이브러리가 필요 없다.
 * `typeof ko`로 파생하지 않는 이유: 리터럴 값 타입이 그대로 굳어버려 `en`이 다른
 * 문자열을 넣는 순간(정상적인 상황) 타입 에러가 나는 함정이 있기 때문이다.
 */
/**
 * mock 투자 대상 sample key. 실존 종목명·티커를 쓰지 않는 중립 샘플의 locale-independent
 * 식별자 — 표시명은 `Messages.app.journalList.subjects`에서만 매핑한다.
 */
export type SampleSubjectKey = 'semiconductorCompanyA' | 'platformCompanyB' | 'batteryCompanyC';

export interface Messages {
  journalLifecycle: {
    remove: string;
    confirm: string;
    retained: string;
    deletedList: string;
    restore: string;
    empty: string;
    more: string;
  };
  journalEdit: {
    edit: string;
    save: string;
    cancel: string;
    reload: string;
    conflict: string;
    failed: string;
    lifecycleFailed: string;
    notice: string;
  };
  common: {
    appName: string;
    loading: string;
    leaveGuard: {
      title: string;
      description: string;
      stay: string;
      leave: string;
      saving: { title: string; description: string; stay: string };
    };
  };
  theme: {
    trigger: string;
    title: string;
    description: string;
    close: string;
    system: string;
    light: string;
    dark: string;
    systemHint: string;
    current: string;
    notPersisted: string;
  };
  nav: {
    review: string;
    journal: string;
    ariaLabel: string;
    signIn: string;
    skipToContent: string;
  };
  auth: {
    entry: {
      eyebrow: string;
      heading: string;
      investmentHeading: string;
      studyHeading: string;
      description: string;
      resumeDescription: string;
      providerAction: string;
      providerNeutralNotice: string;
      cancel: string;
      cancelEntry: string;
      cancelReviewStart: string;
      loading: string;
      failure: string;
      failureDescription: string;
      loginUnavailable: string;
      directFailureDescription: string;
      retry: string;
      noIntent: string;
      resumeNotice: string;
      redirecting: string;
      unavailable: string;
      unavailableDescription: string;
      testBadge: string;
      referenceUserId: string;
      referencePassword: string;
      referenceAction: string;
      loginHeading: string;
      signupHeading: string;
      signupEmail: string;
      signupPassword: string;
      signupAction: string;
      signupPasswordRule: string;
      showPassword: string;
      showPasswordToggle: string;
      goSignupPrompt: string;
      goSignup: string;
      haveAccountPrompt: string;
      goLogin: string;
      signupDone: string;
      signupTooLong: string;
      signupRateLimited: string;
      signupInvalid: string;
      signupUnavailable: string;
    };
  };
  public: {
    home: {
      title: string;
      description: string;
      action: string;
      note: string;
      example: { heading: string; question: string; check: string; judgment: string };
    };
    features: { title: string };
    learn: { title: string };
    notFound: { heading: string; description: string; backHome: string };
    localeSwitcher: { ariaLabel: string };
  };
  /**
   * `RecordTagBadge`(kind: emotion/action/entryType) 전용 label 사전. 이 컴포넌트는
   * 화면·페이지 이름을 알지 못하므로 `app.*` 아래가 아니라 별도 top-level에 둔다.
   */
  recordTags: {
    entryType: { investment: string; study: string };
    action: { interest: string; watching: string; buy: string; sell: string };
    emotion: { FOMO: string; 불안: string; 확신: string; 관망: string; 혼란: string };
  };
  app: {
    home: {
      /** 기존 skeleton route 제목 호환용. 실제 화면 h1은 `hero.heading`을 사용한다. */
      title: string;
      hero: {
        eyebrow: string;
        heading: string;
        description: string;
        action: string;
        ariaLabel: string;
      };
      question: {
        label: string;
        exampleNotice: string;
        placeholder: string;
        helper: string;
        submit: string;
        required: string;
      };
      examples: {
        heading: string;
        items: { etf: string; earnings: string; loss: string };
      };
      policyNotice: string;
      recentRecords: {
        heading: string;
        sampleNotice: string;
        viewAll: string;
        checking: string;
      };
      empty: {
        title: string;
        description: string;
        action: string;
      };
    };
    ask: {
      /** 기존 skeleton 라우트 호환용 제목. 실제 Ask h1은 `header.title`을 사용한다. */
      title: string;
      titleWithQuery: string;
      header: { title: string; backLabel: string };
      empty: { title: string; description: string; cta: string };
      questionLabel: string;
      perspectives: {
        heading: string;
        items: {
          businessContext: string;
          industryTrends: string;
          earningsAssumptions: string;
          pricedInExpectations: string;
          currencyAndRates: string;
          biasAndCounterEvidence: string;
        };
      };
      checklist: {
        heading: string;
        count: string;
        items: {
          businessContext: { title: string; description: string };
          industryTrends: { title: string; description: string };
          earningsAssumptions: { title: string; description: string };
          pricedInExpectations: { title: string; description: string };
          currencyAndRates: { title: string; description: string };
          biasAndCounterEvidence: { title: string; description: string };
        };
      };
      fixtureNotice: string;
      loading: {
        eyebrow: string;
        title: string;
        description: string;
        steps: { question: string; evidence: string; unknown: string };
        provenance: string;
      };
      error: { title: string; description: string; retry: string; edit: string };
      structured: {
        resultTitle: string;
        fixtureLabel: string;
        questionLabel: string;
        checklist: { heading: string; helper: string; progress: string };
        fact: { heading: string; helper: string; sourceLabel: string; asOfLabel: string };
        inference: { heading: string; helper: string; basisLabel: string };
        unknown: { heading: string; helper: string };
        generatedAt: string;
        reviewedAt: string;
        timestampsHeading: string;
        provenance: string;
        partialTitle: string;
        partialDescription: string;
        partialNarrow: string;
      };
      recordQuestions: {
        heading: string;
        items: {
          businessAssumption: string;
          evidenceToCheck: string;
          counterEvidence: string;
        };
      };
      handoff: {
        heading: string;
        description: string;
        investment: { title: string; description: string };
        study: { title: string; description: string };
      };
      navigation: { studyNote: string; investmentRecord: string; askAgain: string };
    };
    journalList: {
      signInRequired: { title: string; description: string; action: string };
      backToReview: string;
      newRecord: string;
      emptyPage: string;
      filteredPagePending: string;
      filteredPageScope: string;
      title: string;
      loading: { title: string; description: string };
      error: { title: string; description: string; retry: string };
      invalidRequest: { title: string; description: string; retry: string };
      invalidResult: { title: string; description: string; retry: string };
      filters: { groupLabel: string; all: string; investment: string; study: string };
      emotionLabel: string;
      noEmotion: string;
      reasoningLabel: string;
      checkedProgress: string;
      countLabel: string;
      emptyAll: { title: string; description: string; cta: string; hint: string };
      emptyFilter: { title: string; description: string; resetAction: string };
      loadMore: string;
      loadingMore: string;
      endOfList: string;
      loadMoreError: { title: string; description: string; retry: string };
      subjects: Record<SampleSubjectKey, string>;
    };
    journalWorkspace: {
      listPaneLabel: string;
      detailPaneLabel: string;
      detailPrompt: { heading: string; description: string };
    };
    journalNew: {
      investment: string;
      study: string;
      backToJournal: string;
      cancelDirectEntry: string;
      entryChoice: {
        authNotice: string;
        authUnavailable: string;
        heading: string;
        prompt: string;
        investment: { title: string; description: string };
        study: { title: string; description: string };
      };
      typeChange: { action: string };
      handoff: {
        originHeading: string;
        originDescription: string;
        questionLabel: string;
        learningDraftNotice: string;
        returnToReview: string;
      };
      decisionContext: {
        title: string;
        switchLabel: string;
        enabledDescription: string;
        disabledDescription: string;
        minimumLabel: string;
        originalQuestionLabel: string;
        checklistLabel: string;
        capturedAtLabel: string;
        checked: string;
        unchecked: string;
        optionalLabel: string;
        optionalDescription: string;
        detailsSummary: string;
        immutableNotice: string;
      };
      form: {
        optional: string;
        checkEntries: string;
        validUnsaved: string;
        testFlowNotice: string;
        saveFlowNotice: string;
        submitTest: string;
        submitSave: string;
        submitting: string;
        saving: string;
        failed: string;
        saveFailed: string;
        saveUnconfirmed: string;
        invalidResult: string;
        invalidRequest: string;
        idempotencyConflict: string;
        networkError: string;
        newSubmission: string;
        newSubmissionConfirm: string;
        newSubmissionConfirmTitle: string;
        newSubmissionKeep: string;
        retry: string;
        validationSummary: string;
        validation: {
          required: string;
          maxLength: string;
          invalidChoice: string;
          invalidDatetime: string;
        };
        investment: {
          assetName: { label: string; placeholder: string; helper: string };
          occurredAt: { label: string; helper: string; now: string; change: string };
          action: { label: string; helper: string };
          reasoning: { label: string; placeholder: string; helper: string; count: string };
          emotion: { label: string; helper: string; none: string };
        };
        study: {
          title: { label: string; placeholder: string; helper: string };
          occurredAt: { label: string; helper: string; now: string; change: string };
          keyContent: { label: string; placeholder: string; helper: string; count: string };
          openQuestions: {
            label: string;
            placeholder: string;
            helper: string;
            add: string;
            remove: string;
            removeShort: string;
            itemLabel: string;
            count: string;
          };
        };
      };
      invalidType: {
        heading: string;
        description: string;
        investmentAction: string;
        studyAction: string;
      };
    };
    journalDetail: {
      title: string;
      headerTitle: string;
      backLabel: string;
      metadata: {
        recordType: string;
        recordedAt: string;
        timeZone: string;
        createdAt: string;
        updatedAt: string;
        subject: string;
        pastAction: string;
        pastEmotion: string;
      };
      investment: {
        reasoningHeading: string;
        questionHeading: string;
        aiChecklistHeading: string;
        recordHeading: string;
        checkedItemsHeading: string;
      };
      study: {
        keyContentHeading: string;
        openQuestionsHeading: string;
        noOpenQuestions: string;
        questionHeading: string;
        summaryHeading: string;
        nextChecksHeading: string;
      };
      itemCount: string;
      checkedProgress: string;
      checkedStatus: string;
      uncheckedStatus: string;
      decisionContext: {
        heading: string;
        snapshotLabel: string;
        originalQuestionLabel: string;
        checklistLabel: string;
        versionLabel: string;
        capturedAtLabel: string;
        checked: string;
        unchecked: string;
        optionalEvidenceLabel: string;
        noOptionalEvidence: string;
        immutableNotice: string;
      };
      navigation: { review: string; list: string };
      loading: { title: string; description: string };
      error: { title: string; description: string; retry: string };
      invalidRequest: { title: string; description: string; retry: string };
      invalidResult: { title: string; description: string; retry: string };
      notFound: { heading: string; description: string; listAction: string };
    };
    journalReview: {
      saveUnavailable: string;
      exampleOnly: string;
      /** 기존 skeleton 및 route 제목 호환용. 실제 화면 h1은 `headerTitle`을 사용한다. */
      title: string;
      headerTitle: string;
      backLabel: string;
      metadata: {
        recordType: string;
        recordedAt: string;
        pastAction: string;
        pastEmotion: string;
      };
      summary: { heading: string };
      status: { checked: string; unchecked: string };
      investment: {
        questionHeading: string;
        memoHeading: string;
        statusHeading: string;
        reflectionHeading: string;
        prompts: {
          assumption: string;
          uncheckedImpact: string;
          counterEvidence: string;
          nextChecks: string;
        };
      };
      study: {
        questionHeading: string;
        memoHeading: string;
        statusHeading: string;
        reflectionHeading: string;
        prompts: {
          understanding: string;
          revisit: string;
          nextQuestion: string;
        };
      };
      retrospective: {
        originalHeading: string;
        originalDetails: string;
        editorHeading: string;
        editorDescription: string;
        timestampLabel: string;
        bodyLabel: string;
        bodyPrompt: string;
        bodyPlaceholder: string;
        outcomeHeading: string;
        outcomeDescription: string;
        outcomeLabel: string;
        outcomePlaceholder: string;
        qualityHeading: string;
        qualityDescription: string;
        qualityLabel: string;
        qualityPlaceholder: string;
        nextCheckLabel: string;
        nextCheckPlaceholder: string;
        save: string;
        saving: string;
        saveError: string;
        retry: string;
        savedHeading: string;
        savedNotice: string;
        savedAtLabel: string;
        separateRecordNotice: string;
        immutableNotice: string;
        validationRequired: string;
      };
      policyNotice: string;
      navigation: { detail: string };
      notFound: { heading: string; description: string; listAction: string };
    };
    onboarding: {
      /** 기존 skeleton 라우트 호환용 제목. 실제 온보딩 h1은 `hero.title`을 사용한다. */
      title: string;
      productName: string;
      tagline: string;
      hero: { title: string; description: string };
      notProvided: {
        heading: string;
        items: {
          recommendation: { title: string; description: string };
          priceGuidance: { title: string; description: string };
          allocation: { title: string; description: string };
          predictionOrDelegation: { title: string; description: string };
        };
      };
      provided: {
        heading: string;
        items: {
          questionContext: { title: string; description: string };
          checklist: { title: string; description: string };
          decisionRecord: { title: string; description: string };
          review: { title: string; description: string };
        };
      };
      cta: string;
      disclaimer: string;
    };
    notFound: { heading: string; description: string; backHome: string };
  };
  analysis: {
    tableTitle: string;
    tableCaption: string;
    colPeriod: string;
    colRevenue: string;
    colOperatingIncome: string;
    colOperatingMargin: string;
    colQoq: string;
    colYoy: string;
    noValue: string;
    chartTitle: string;
    chartAria: string;
    metricRevenue: string;
    metricOperatingIncome: string;
    basis: { consolidated: string; separate: string };
    reportStatus: { preliminary: string; confirmed: string };
    claimKind: { fact: string; calculation: string; interpretation: string };
    sourceTitle: string;
    receiptNumber: string;
    receiptDate: string;
    openSource: string;
    retrievedAt: string;
    timelineTitle: string;
    progressTitle: string;
    stage: { fetch: string; normalize: string; calculate: string };
    stageStatus: { pending: string; running: string; done: string; failed: string };
    retry: string;
    pageTitle: string;
    signInRequired: { title: string; description: string; action: string; backToAnalysis: string };
    signInUnavailable: { title: string; description: string };
    query: {
      title: string;
      stockCode: string;
      stockCodeHint: string;
      bsnsYear: string;
      period: string;
      basis: string;
      submit: string;
      loading: string;
      resultTitle: string;
      companyLabel: string;
      invalidStockCode: string;
      invalidYear: string;
      networkError: string;
      httpError: string;
      malformedResponse: string;
      periodOption: { Q1: string; H1: string; Q3: string; ANNUAL: string };
      basisOption: { consolidated: string; separate: string };
    };
    interpretation: {
      title: string;
      hidden: {
        SKIPPED: string;
        UNAVAILABLE: string;
        OMITTED_NUMERIC_MISMATCH: string;
        OMITTED_POLICY_VIOLATION: string;
      };
    };
    resultStatus: {
      OK: string;
      NO_DATA: string;
      LIMIT_EXCEEDED: string;
      KEY_ERROR: string;
      INVALID_REQUEST: string;
      UNKNOWN_COMPANY: string;
      UPSTREAM_ERROR: string;
      UNKNOWN: string;
      PARTIAL: string;
      UNSUPPORTED_CURRENCY: string;
      UPSTREAM_MAINTENANCE: string;
      DATA_SOURCE_NOT_CONFIGURED: string;
    };
    demoNotice: string;
    unitEok: string;
    periodLabel: string;
    periodAnnual: string;
    periodUnknown: string;
    reportName: string;
    unitPercent: string;
  };
}

type DotPaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${DotPaths<T[K]>}`;
}[keyof T & string];

/**
 * `Messages`의 모든 leaf(string) 값에 대한 dot-path key 유니언. 예:
 * `'public.home.title'`, `'app.journalDetail.title'`. 존재하지 않는 키를 넘기면
 * `t()` 호출부에서 컴파일 타임에 막힌다.
 */
export type MessageKey = DotPaths<Messages>;

export const MESSAGES: Record<Locale, Messages> = { ko, en };

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}

/**
 * 각 locale이 "자기 자신"을 가리키는 이름(예: 링크 라벨). 현재 뷰잉 locale에 따라
 * 번역되는 문구가 아니라 대상 locale 고유의 표기이므로 `Messages`와는 별도 테이블로
 * 관리한다.
 */
export const LOCALE_LABELS: Record<Locale, string> = {
  ko: '한국어',
  en: 'English',
};
