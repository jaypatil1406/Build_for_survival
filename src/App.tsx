import {Provider} from 'react-redux';
import MainContainer from './containers/MainContainer';
import store from './store';
export default function App(){return <Provider store={store}><MainContainer/></Provider>}
